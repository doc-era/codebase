import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { X509Certificate } from 'node:crypto';
import { firstValueFrom } from 'rxjs';
import * as forge from 'node-forge';
import {
  CrlValidationResult,
  RevocationReason,
} from '../types/revocation.types';
import { CrlCacheService } from './crl-cache.service';
import { getCaIssuersUrls, getCrlUrls } from './certificate-urls';
import { getP12Certificates } from '../../../../../shared/utils/p12-certificates';
import {
  childrenOf,
  collectUris,
  contextTag,
  DerNode,
  expectTag,
  parseDer,
  readExtensions,
  readIntegerHex,
  readTime,
  TAG,
} from './pki/der';
import {
  CertificateFields,
  nameKey,
  readCertificateFields,
  readSignedStructure,
  resolveIssuer,
  toX509,
  verifySignedStructure,
} from './pki/certificates';
import { revocationReasonFromCode } from './pki/revocation-reason';

const OID_CRL_REASON = '2.5.29.21';
const OID_DELTA_CRL_INDICATOR = '2.5.29.27';
const OID_ISSUING_DISTRIBUTION_POINT = '2.5.29.28';
const OID_CERTIFICATE_ISSUER = '2.5.29.29';
const OID_AUTHORITY_KEY_IDENTIFIER = '2.5.29.35';
const OID_CRL_NUMBER = '2.5.29.20';

/** Tolerated clock difference between us and the CA. */
const CLOCK_SKEW_MS = 5 * 60 * 1000;
/** RFC 5280 requires nextUpdate; without it, trust a CRL for one day. */
const DEFAULT_VALIDITY_MS = 24 * 60 * 60 * 1000;

type RevokedEntry = { revocationDate: Date; reason: RevocationReason };

type VerifiedCrl = {
  /** DER, also when the CRL was published as PEM (DSS needs DER). */
  der: Buffer;
  thisUpdate: Date;
  nextUpdate: Date;
  /** Revoked serials (normalized hex) → entry. */
  revoked: Map<string, RevokedEntry>;
};

/**
 * Service for validating certificates using CRL (Certificate Revocation List)
 * Implements RFC 5280
 *
 * A CRL is only used when its signature verifies with the key of the
 * certificate's issuer, it is issued under the certificate's issuer name, it
 * is current (thisUpdate/nextUpdate), and it is a complete CRL for the
 * distribution point it was fetched from. Otherwise that CRL is rejected, and
 * when no CRL can be trusted the check fails (status unknown), which the
 * orchestrator handles per BLOCK_ON_REVOCATION_CHECK_FAILURE.
 */
@Injectable()
export class CrlValidatorService {
  private readonly logger = new Logger(CrlValidatorService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly crlCacheService: CrlCacheService,
  ) {}

  /**
   * Validate certificate revocation status using CRL
   *
   * @param certificateBuffer - P12/PFX certificate buffer
   * @param password - Optional certificate password
   * @returns CRL validation result
   */
  public async validateCertificate(
    certificateBuffer: Buffer,
    password?: string,
  ): Promise<CrlValidationResult> {
    try {
      const { signer, others } = this.readP12(certificateBuffer, password);

      // CRL URLs from the certificate CDP extension
      const crlUrls = getCrlUrls(signer);
      if (crlUrls.length === 0) {
        this.logger.warn('No CRL URLs found in certificate');
        throw new Error('No CRL distribution points found');
      }

      this.logger.debug(`Found ${crlUrls.length} CRL URL(s)`);

      // The CRL is verified against the issuer's key.
      const cert = toX509(signer);
      const issuer = await resolveIssuer(
        cert,
        others.map(toX509),
        getCaIssuersUrls(signer),
        (url) => this.download(url),
      );
      if (!issuer) {
        throw new Error(
          'Issuer certificate not found: the CRL cannot be verified',
        );
      }
      const certFields = readCertificateFields(cert);

      // Try each CRL URL until one works
      for (const crlUrl of crlUrls) {
        try {
          return await this.validateAgainstCrl(
            certFields,
            issuer,
            crlUrl,
            crlUrls,
          );
        } catch (error) {
          this.logger.warn(
            `CRL validation failed for ${crlUrl}: ${error.message}`,
          );
          // Continue to next URL
        }
      }

      throw new Error('All CRL validations failed');
    } catch (error) {
      this.logger.error('CRL validation failed', error);
      throw error;
    }
  }

  private readP12(p12Buffer: Buffer, password?: string) {
    try {
      const p12Der = forge.util.decode64(p12Buffer.toString('base64'));
      const p12Asn1 = forge.asn1.fromDer(p12Der);
      const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password || '');
      return getP12Certificates(p12);
    } catch (error) {
      this.logger.error('Failed to extract certificate from P12', error);
      throw error;
    }
  }

  /**
   * Validate certificate against a specific CRL
   */
  private async validateAgainstCrl(
    cert: CertificateFields,
    issuer: X509Certificate,
    crlUrl: string,
    certCrlUrls: string[],
  ): Promise<CrlValidationResult> {
    this.logger.debug(`Validating against CRL: ${crlUrl}`);

    // The cache holds raw bytes; they are verified on every use.
    const cachedCrl = await this.crlCacheService.getCachedCrl(crlUrl);
    let crl: VerifiedCrl;

    if (cachedCrl) {
      this.logger.debug(`Using cached CRL for ${crlUrl}`);
      crl = this.verifyCrl(cachedCrl.crlData, cert, issuer, certCrlUrls);
    } else {
      crl = this.verifyCrl(
        await this.download(crlUrl, 'CRL_TIMEOUT_MS', 15000),
        cert,
        issuer,
        certCrlUrls,
      );
      // Only verified CRLs are cached.
      await this.crlCacheService.cacheCrl(
        crlUrl,
        crl.der,
        crl.thisUpdate,
        crl.nextUpdate,
      );
    }

    const entry = crl.revoked.get(cert.serialHex);
    if (entry) {
      this.logger.warn(
        `Certificate ${cert.serialHex} is REVOKED since ${entry.revocationDate.toISOString()}`,
      );
    } else {
      this.logger.debug(`Certificate ${cert.serialHex} is NOT in CRL (valid)`);
    }

    return {
      isRevoked: !!entry,
      revocationDate: entry?.revocationDate,
      revocationReason: entry?.reason,
      crlUrl,
      thisUpdate: crl.thisUpdate,
      nextUpdate: crl.nextUpdate,
      rawData: crl.der,
      certificateSerialNumber: cert.serialHex,
    };
  }

  private async download(
    url: string,
    timeoutKey = 'CRL_TIMEOUT_MS',
    defaultTimeout = 15000,
  ): Promise<Buffer> {
    try {
      this.logger.debug(`Downloading ${url}`);

      const response = await firstValueFrom(
        this.httpService.get(url, {
          responseType: 'arraybuffer',
          timeout: this.configService.get<number>(timeoutKey, defaultTimeout),
          maxContentLength: 50 * 1024 * 1024, // 50MB max
        }),
      );

      const buffer = Buffer.from(response.data);
      this.logger.debug(`Downloaded ${buffer.length} bytes from ${url}`);
      return buffer;
    } catch (error) {
      this.logger.error(`Failed to download ${url}: ${error.message}`);
      throw error;
    }
  }

  /** CRL bytes as DER (CAs publish DER; some mirrors serve PEM). */
  private toDer(crlBuffer: Buffer): Buffer {
    const text = crlBuffer.toString('latin1');
    if (!text.includes('-----BEGIN X509 CRL-----')) return crlBuffer;
    return Buffer.from(
      text
        .replace(/-----BEGIN X509 CRL-----/g, '')
        .replace(/-----END X509 CRL-----/g, '')
        .replace(/\s/g, ''),
      'base64',
    );
  }

  /**
   * Parses a CRL and checks that it can be trusted for `cert`
   * (RFC 5280, 6.3.3). Throws when it can't.
   *
   * CertificateList ::= SEQUENCE { tbsCertList, signatureAlgorithm, signature }
   * TBSCertList ::= SEQUENCE { version OPTIONAL, signature, issuer, thisUpdate,
   *   nextUpdate OPTIONAL, revokedCertificates OPTIONAL,
   *   crlExtensions [0] EXPLICIT OPTIONAL }
   */
  private verifyCrl(
    crlBuffer: Buffer,
    cert: CertificateFields,
    issuer: X509Certificate,
    certCrlUrls: string[],
  ): VerifiedCrl {
    const der = this.toDer(crlBuffer);
    const signed = readSignedStructure(parseDer(der));

    if (!verifySignedStructure(signed, issuer.publicKey)) {
      throw new Error(
        "CRL signature does not verify with the issuer's public key",
      );
    }

    const fields = childrenOf(signed.tbs);
    let index = fields[0].tag === TAG.INTEGER ? 1 : 0; // version
    const innerAlgorithm = fields[index++];
    if (!innerAlgorithm.raw.equals(signed.algorithm.raw)) {
      throw new Error('CRL signature algorithms do not match');
    }

    const crlIssuer = expectTag(fields[index++], TAG.SEQUENCE);
    if (nameKey(crlIssuer) !== nameKey(cert.issuer)) {
      throw new Error("CRL issuer does not match the certificate's issuer");
    }

    const thisUpdate = readTime(fields[index++]);
    let nextUpdate: Date | null = null;
    if (
      fields[index] &&
      (fields[index].tag === TAG.UTC_TIME ||
        fields[index].tag === TAG.GENERALIZED_TIME)
    ) {
      nextUpdate = readTime(fields[index++]);
    }
    const revokedNode =
      fields[index]?.tag === TAG.SEQUENCE ? fields[index++] : undefined;
    const extensionsNode =
      fields[index]?.tag === contextTag(0, true) ? fields[index++] : undefined;

    const now = Date.now();
    if (thisUpdate.getTime() > now + CLOCK_SKEW_MS) {
      throw new Error('CRL thisUpdate is in the future');
    }
    const validUntil =
      nextUpdate ?? new Date(thisUpdate.getTime() + DEFAULT_VALIDITY_MS);
    if (validUntil.getTime() < now - CLOCK_SKEW_MS) {
      throw new Error(
        `CRL expired (nextUpdate ${validUntil.toISOString()}); not trusted`,
      );
    }

    if (extensionsNode) {
      this.checkCrlExtensions(childrenOf(extensionsNode)[0], certCrlUrls);
    }

    const revoked = new Map<string, RevokedEntry>();
    for (const entry of revokedNode ? childrenOf(revokedNode) : []) {
      // SEQUENCE { userCertificate, revocationDate, crlEntryExtensions OPTIONAL }
      const [serial, date, entryExtensions] = childrenOf(
        expectTag(entry, TAG.SEQUENCE),
      );
      const reason = this.readEntryReason(entryExtensions);
      if (reason === RevocationReason.REMOVE_FROM_CRL) continue;
      revoked.set(readIntegerHex(serial), {
        revocationDate: readTime(date),
        reason,
      });
    }

    this.logger.debug(`Verified CRL: ${revoked.size} revoked certificate(s)`);

    return { der, thisUpdate, nextUpdate: validUntil, revoked };
  }

  /**
   * Only complete CRLs that cover end-entity certificates for all reasons,
   * published for one of the certificate's distribution points, are used.
   * Unknown critical extensions make the CRL unusable (RFC 5280, 5.2).
   */
  private checkCrlExtensions(node: DerNode, certCrlUrls: string[]): void {
    for (const extension of readExtensions(node)) {
      switch (extension.oid) {
        case OID_ISSUING_DISTRIBUTION_POINT:
          this.checkIssuingDistributionPoint(extension.value, certCrlUrls);
          break;
        case OID_DELTA_CRL_INDICATOR:
          throw new Error('Delta CRLs are not supported');
        case OID_CRL_NUMBER:
        case OID_AUTHORITY_KEY_IDENTIFIER:
          break;
        default:
          if (extension.critical) {
            throw new Error(
              `Unsupported critical CRL extension ${extension.oid}`,
            );
          }
      }
    }
  }

  /**
   * IssuingDistributionPoint ::= SEQUENCE { distributionPoint [0],
   *   onlyContainsUserCerts [1], onlyContainsCACerts [2],
   *   onlySomeReasons [3], indirectCRL [4], onlyContainsAttributeCerts [5] }
   */
  private checkIssuingDistributionPoint(
    value: Buffer,
    certCrlUrls: string[],
  ): void {
    const fields = childrenOf(expectTag(parseDer(value), TAG.SEQUENCE));
    const isTrue = (n: number) =>
      fields.some(
        (field) => field.tag === contextTag(n, false) && field.content[0] !== 0,
      );

    if (isTrue(2) || isTrue(5)) {
      throw new Error('CRL does not cover end-entity certificates');
    }
    if (fields.some((field) => field.tag === contextTag(3, false))) {
      throw new Error('Partial CRL (onlySomeReasons) is not supported');
    }
    if (isTrue(4)) {
      throw new Error('Indirect CRLs are not supported');
    }

    const distributionPoint = fields.find(
      (field) => field.tag === contextTag(0, true),
    );
    const urls = distributionPoint ? collectUris(distributionPoint) : [];
    if (urls.length > 0 && !urls.some((url) => certCrlUrls.includes(url))) {
      throw new Error(
        "CRL distribution point does not match the certificate's",
      );
    }
  }

  private readEntryReason(node: DerNode | undefined): RevocationReason {
    if (!node) return RevocationReason.UNSPECIFIED;
    let reason = RevocationReason.UNSPECIFIED;
    for (const extension of readExtensions(node)) {
      if (extension.oid === OID_CRL_REASON) {
        reason = revocationReasonFromCode(
          expectTag(parseDer(extension.value), TAG.ENUMERATED).content[0],
        );
      } else if (
        extension.oid === OID_CERTIFICATE_ISSUER ||
        extension.critical
      ) {
        throw new Error(
          `Unsupported CRL entry extension ${extension.oid} (indirect CRL?)`,
        );
      }
    }
    return reason;
  }
}
