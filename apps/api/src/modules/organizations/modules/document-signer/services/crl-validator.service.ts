import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as forge from 'node-forge';
import {
  CrlValidationResult,
  RevocationReason,
} from '../types/revocation.types';
import { CrlCacheService } from './crl-cache.service';

/**
 * Service for validating certificates using CRL (Certificate Revocation List)
 * Implements RFC 5280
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
      // 1. Extract certificate from P12
      const cert = this.extractCertificateFromP12(certificateBuffer, password);

      // 2. Get CRL URLs from certificate CDP extension
      const crlUrls = this.extractCrlUrls(cert);
      if (crlUrls.length === 0) {
        this.logger.warn('No CRL URLs found in certificate');
        throw new Error('No CRL distribution points found');
      }

      this.logger.debug(`Found ${crlUrls.length} CRL URL(s)`);

      // 3. Try each CRL URL until one works
      for (const crlUrl of crlUrls) {
        try {
          return await this.validateAgainstCrl(cert, crlUrl);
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

  /**
   * Extract certificate from P12/PFX buffer
   */
  private extractCertificateFromP12(
    p12Buffer: Buffer,
    password?: string,
  ): forge.pki.Certificate {
    try {
      const p12Der = forge.util.decode64(p12Buffer.toString('base64'));
      const p12Asn1 = forge.asn1.fromDer(p12Der);
      const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password || '');

      const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
      const certBag = certBags[forge.pki.oids.certBag]?.[0];

      if (!certBag || !certBag.cert) {
        throw new Error('No certificate found in P12');
      }

      return certBag.cert;
    } catch (error) {
      this.logger.error('Failed to extract certificate from P12', error);
      throw error;
    }
  }

  /**
   * Extract CRL URLs from certificate CDP (CRL Distribution Points) extension
   */
  private extractCrlUrls(cert: forge.pki.Certificate): string[] {
    try {
      const cdpExtension = cert.extensions.find(
        (ext) => ext.name === 'cRLDistributionPoints',
      );

      if (!cdpExtension || !cdpExtension.value) {
        return [];
      }

      const urls: string[] = [];
      const cdpValue = cdpExtension.value as string;

      // Extract HTTP URLs from CDP extension
      const urlMatches = cdpValue.match(/http:\/\/[^\s,]+\.crl/gi);
      if (urlMatches) {
        urls.push(...urlMatches);
      }

      return urls;
    } catch (error) {
      this.logger.error('Failed to extract CRL URLs', error);
      return [];
    }
  }

  /**
   * Validate certificate against a specific CRL
   */
  private async validateAgainstCrl(
    cert: forge.pki.Certificate,
    crlUrl: string,
  ): Promise<CrlValidationResult> {
    this.logger.debug(`Validating against CRL: ${crlUrl}`);

    // 1. Try to get CRL from cache
    const cachedCrl = await this.crlCacheService.getCachedCrl(crlUrl);
    let crlBuffer: Buffer;
    let crl: any;

    if (cachedCrl) {
      this.logger.debug(`Using cached CRL for ${crlUrl}`);
      crlBuffer = cachedCrl.crlData;
      crl = this.parseCrl(crlBuffer);
    } else {
      // 2. Download CRL
      crlBuffer = await this.downloadCrl(crlUrl);

      // 3. Parse CRL
      crl = this.parseCrl(crlBuffer);

      // 4. Cache CRL
      await this.crlCacheService.cacheCrl(
        crlUrl,
        crlBuffer,
        crl.thisUpdate,
        crl.nextUpdate,
      );
    }

    // 5. Check if certificate is revoked
    const revocationInfo = this.isCertificateRevoked(cert, crl);

    // Get certificate serial number for LTV
    const serialNumber = cert.serialNumber;

    return {
      isRevoked: revocationInfo.isRevoked,
      revocationDate: revocationInfo.revocationDate,
      revocationReason: revocationInfo.revocationReason,
      crlUrl,
      thisUpdate: crl.thisUpdate,
      nextUpdate: crl.nextUpdate,
      rawData: crlBuffer,
      certificateSerialNumber: serialNumber,
    };
  }

  /**
   * Download CRL from URL
   */
  private async downloadCrl(crlUrl: string): Promise<Buffer> {
    try {
      this.logger.debug(`Downloading CRL from ${crlUrl}`);

      const timeout = this.configService.get<number>('CRL_TIMEOUT_MS', 15000);

      const response = await firstValueFrom(
        this.httpService.get(crlUrl, {
          responseType: 'arraybuffer',
          timeout,
          maxContentLength: 50 * 1024 * 1024, // 50MB max
        }),
      );

      const buffer = Buffer.from(response.data);
      this.logger.debug(`Downloaded CRL: ${buffer.length} bytes`);

      return buffer;
    } catch (error) {
      this.logger.error(
        `Failed to download CRL from ${crlUrl}: ${error.message}`,
      );
      throw error;
    }
  }

  /**
   * Parse CRL (DER or PEM format)
   */
  private parseCrl(crlBuffer: Buffer): any {
    try {
      let crlDer: string;

      // Check if it's PEM format
      const crlString = crlBuffer.toString('utf-8');
      if (crlString.includes('-----BEGIN X509 CRL-----')) {
        // PEM format
        const pem = crlString
          .replace(/-----BEGIN X509 CRL-----/g, '')
          .replace(/-----END X509 CRL-----/g, '')
          .replace(/\s/g, '');
        crlDer = forge.util.decode64(pem);
      } else {
        // DER format
        crlDer = crlBuffer.toString('binary');
      }

      // Parse CRL ASN.1 structure
      const crlAsn1 = forge.asn1.fromDer(crlDer);

      // CRL structure:
      // CertificateList ::= SEQUENCE {
      //   tbsCertList        TBSCertList,
      //   signatureAlgorithm AlgorithmIdentifier,
      //   signatureValue     BIT STRING }
      //
      // TBSCertList ::= SEQUENCE {
      //   version                 Version OPTIONAL,
      //   signature               AlgorithmIdentifier,
      //   issuer                  Name,
      //   thisUpdate              Time,
      //   nextUpdate              Time OPTIONAL,
      //   revokedCertificates     SEQUENCE OF SEQUENCE {...} OPTIONAL
      // }

      const crlValue = crlAsn1.value as forge.asn1.Asn1[];
      const tbsCertList = crlValue[0] as forge.asn1.Asn1;
      const tbsCertListValue = tbsCertList.value as forge.asn1.Asn1[];

      // Find thisUpdate and nextUpdate by type (UTCTime=23 or GeneralizedTime=24)
      let thisUpdate: Date | null = null;
      let nextUpdate: Date | null = null;
      let revokedCertsIndex = -1;

      for (let i = 0; i < tbsCertListValue.length; i++) {
        const item = tbsCertListValue[i];

        // Time types: UTCTime (23) or GeneralizedTime (24)
        if (item.type === 23 || item.type === 24) {
          if (!thisUpdate) {
            thisUpdate = this.parseTime(item);
          } else if (!nextUpdate) {
            nextUpdate = this.parseTime(item);
          }
        }

        // SEQUENCE type (16) with array value could be revoked certificates
        // But we need to check if it contains certificate entries (not just algorithm)
        if (
          item.type === forge.asn1.Type.SEQUENCE &&
          Array.isArray(item.value) &&
          item.value.length > 0
        ) {
          // Check if first element is also a SEQUENCE with at least 2 elements
          // (serial number + revocation date)
          const firstEntry = item.value[0];
          if (
            firstEntry &&
            firstEntry.type === forge.asn1.Type.SEQUENCE &&
            Array.isArray(firstEntry.value) &&
            firstEntry.value.length >= 2
          ) {
            revokedCertsIndex = i;
          }
        }
      }

      if (!thisUpdate) {
        throw new Error('Could not find thisUpdate in CRL');
      }

      // Extract revoked certificates if present
      const revokedCertificates: any[] = [];
      if (revokedCertsIndex >= 0) {
        const revokedCertsValue = tbsCertListValue[revokedCertsIndex];

        if (Array.isArray(revokedCertsValue.value)) {
          for (const revokedCertEntry of revokedCertsValue.value) {
            try {
              if (
                revokedCertEntry.type === forge.asn1.Type.SEQUENCE &&
                Array.isArray(revokedCertEntry.value)
              ) {
                const revokedEntryValue =
                  revokedCertEntry.value as forge.asn1.Asn1[];

                // First element should be the serial number (INTEGER)
                if (
                  revokedEntryValue[0] &&
                  revokedEntryValue[0].type === forge.asn1.Type.INTEGER
                ) {
                  const serialNumber = forge.util.bytesToHex(
                    revokedEntryValue[0].value as string,
                  );
                  const revocationDate = this.parseTime(revokedEntryValue[1]);

                  revokedCertificates.push({
                    serialNumber,
                    revocationDate,
                  });
                }
              }
            } catch (entryError) {
              this.logger.warn(
                `Failed to parse revoked certificate entry: ${entryError.message}`,
              );
              // Continue processing other entries
            }
          }
        }
      }

      this.logger.debug(
        `Parsed CRL: ${revokedCertificates.length} revoked certificate(s)`,
      );

      return {
        thisUpdate: thisUpdate!,
        nextUpdate: nextUpdate || new Date(Date.now() + 24 * 60 * 60 * 1000), // Default 24h if not present
        revokedCertificates,
      };
    } catch (error) {
      this.logger.error('Failed to parse CRL', error);
      throw error;
    }
  }

  /**
   * Parse ASN.1 time value
   */
  private parseTime(timeAsn1: any): Date {
    try {
      const timeStr = timeAsn1.value;
      // UTCTime format: YYMMDDhhmmssZ
      // GeneralizedTime format: YYYYMMDDhhmmssZ

      if (timeStr.length === 13) {
        // UTCTime
        const year = parseInt(timeStr.substring(0, 2), 10);
        const fullYear = year < 50 ? 2000 + year : 1900 + year;
        const month = parseInt(timeStr.substring(2, 4), 10) - 1;
        const day = parseInt(timeStr.substring(4, 6), 10);
        const hour = parseInt(timeStr.substring(6, 8), 10);
        const minute = parseInt(timeStr.substring(8, 10), 10);
        const second = parseInt(timeStr.substring(10, 12), 10);

        return new Date(Date.UTC(fullYear, month, day, hour, minute, second));
      } else if (timeStr.length === 15) {
        // GeneralizedTime
        const year = parseInt(timeStr.substring(0, 4), 10);
        const month = parseInt(timeStr.substring(4, 6), 10) - 1;
        const day = parseInt(timeStr.substring(6, 8), 10);
        const hour = parseInt(timeStr.substring(8, 10), 10);
        const minute = parseInt(timeStr.substring(10, 12), 10);
        const second = parseInt(timeStr.substring(12, 14), 10);

        return new Date(Date.UTC(year, month, day, hour, minute, second));
      }

      throw new Error(`Invalid time format: ${timeStr}`);
    } catch (error) {
      this.logger.error('Failed to parse time', error);
      return new Date();
    }
  }

  /**
   * Check if certificate is in the revoked list
   */
  private isCertificateRevoked(
    cert: forge.pki.Certificate,
    crl: any,
  ): {
    isRevoked: boolean;
    revocationDate?: Date;
    revocationReason?: RevocationReason;
  } {
    const certSerial = cert.serialNumber;

    for (const revokedCert of crl.revokedCertificates) {
      if (revokedCert.serialNumber === certSerial) {
        this.logger.warn(
          `Certificate ${certSerial} is REVOKED since ${revokedCert.revocationDate}`,
        );

        return {
          isRevoked: true,
          revocationDate: revokedCert.revocationDate,
          revocationReason: RevocationReason.UNSPECIFIED,
        };
      }
    }

    this.logger.debug(`Certificate ${certSerial} is NOT in CRL (valid)`);
    return { isRevoked: false };
  }
}
