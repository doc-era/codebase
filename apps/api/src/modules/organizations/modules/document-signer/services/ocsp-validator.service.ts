import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { randomBytes, X509Certificate } from 'node:crypto';
import { firstValueFrom } from 'rxjs';
import * as forge from 'node-forge';
import { OcspValidationResult, OcspStatus } from '../types/revocation.types';
import { getCaIssuersUrls, getOcspUrls } from './certificate-urls';
import { getP12Certificates } from '../../../../../shared/utils/p12-certificates';
import {
  childrenOf,
  contextTag,
  DerNode,
  expectTag,
  parseDer,
  readExtensions,
  readIntegerHex,
  readOid,
  readTime,
  TAG,
} from './pki/der';
import {
  CertificateFields,
  hash,
  HASH_ALGORITHMS,
  isIssuedBy,
  isValidAt,
  readCertificateFields,
  readSignedStructure,
  resolveIssuer,
  toX509,
  verifySignedStructure,
} from './pki/certificates';
import { revocationReasonFromCode } from './pki/revocation-reason';

const OID_SHA1 = '1.3.14.3.2.26';
const OID_OCSP_BASIC = '1.3.6.1.5.5.7.48.1.1';
const OID_OCSP_NONCE = '1.3.6.1.5.5.7.48.1.2';
const OID_KP_OCSP_SIGNING = '1.3.6.1.5.5.7.3.9';

/** RFC 8954: nonces of up to 32 octets; 16 is accepted by every responder. */
const NONCE_LENGTH = 16;
/** Tolerated clock difference between us and the responder. */
const CLOCK_SKEW_MS = 5 * 60 * 1000;
/**
 * A response without nextUpdate claims to be live data. Without a matching
 * nonce, accept it only if it was produced recently, so an old "good"
 * response can't be replayed.
 */
const MAX_AGE_WITHOUT_NEXT_UPDATE_MS = 60 * 60 * 1000;

type OcspContext = {
  cert: CertificateFields;
  issuer: X509Certificate;
  issuerFields: CertificateFields;
  nonce: Buffer;
  responderUrl: string;
  rawData: Buffer;
};

/** A response that can't be trusted: reported as UNKNOWN, never GOOD. */
class UntrustedOcspResponse extends Error {}

/**
 * Service for validating certificates using OCSP (Online Certificate Status Protocol)
 * Implements RFC 6960
 *
 * A status is reported as GOOD or REVOKED only when the response is signed by
 * the certificate's issuer (or by a responder certificate the issuer
 * delegated with id-kp-OCSPSigning), answers for this exact certificate,
 * is current and echoes our nonce when it carries one. Anything else is
 * UNKNOWN so the orchestrator falls back to the CRL.
 */
@Injectable()
export class OcspValidatorService {
  private readonly logger = new Logger(OcspValidatorService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {}

  /**
   * Validate certificate revocation status using OCSP
   *
   * @param certificateBuffer - P12/PFX certificate buffer
   * @param password - Optional certificate password
   * @returns OCSP validation result
   */
  public async validateCertificate(
    certificateBuffer: Buffer,
    password?: string,
  ): Promise<OcspValidationResult> {
    try {
      const { signer, others } = this.readP12(certificateBuffer, password);

      const ocspUrl = getOcspUrls(signer)[0];
      if (!ocspUrl) {
        return this.unknown('', Buffer.alloc(0), 'No OCSP URL in certificate');
      }

      this.logger.debug(`OCSP URL found: ${ocspUrl}`);

      // The issuer is required to build the CertID and to verify the answer.
      const cert = toX509(signer);
      const issuer = await resolveIssuer(
        cert,
        others.map(toX509),
        getCaIssuersUrls(signer),
        (url) => this.download(url),
      );
      if (!issuer) {
        return this.unknown(
          ocspUrl,
          Buffer.alloc(0),
          'Issuer certificate not found',
        );
      }

      const context = {
        cert: readCertificateFields(cert),
        issuer,
        issuerFields: readCertificateFields(issuer),
        nonce: randomBytes(NONCE_LENGTH),
        responderUrl: ocspUrl,
      };

      const ocspRequest = this.buildOcspRequest(context);

      const timeout = this.configService.get<number>('OCSP_TIMEOUT_MS', 5000);
      const ocspResponse = await this.sendOcspRequest(
        ocspUrl,
        ocspRequest,
        timeout,
      );

      return this.parseOcspResponse({ ...context, rawData: ocspResponse });
    } catch (error) {
      this.logger.error('OCSP validation failed', error);
      throw error;
    }
  }

  private readP12(p12Buffer: Buffer, password?: string) {
    const p12Der = forge.util.decode64(p12Buffer.toString('base64'));
    const p12Asn1 = forge.asn1.fromDer(p12Der);
    const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password || '');
    return getP12Certificates(p12);
  }

  private async download(url: string): Promise<Buffer> {
    const response = await firstValueFrom(
      this.httpService.get(url, {
        responseType: 'arraybuffer',
        timeout: this.configService.get<number>('OCSP_TIMEOUT_MS', 5000),
      }),
    );
    return Buffer.from(response.data);
  }

  /**
   * OCSPRequest (RFC 6960, 4.1.1) for one certificate, with a nonce
   * extension (RFC 8954).
   */
  private buildOcspRequest(context: Omit<OcspContext, 'rawData'>): Buffer {
    const { asn1 } = forge;
    const sequence = (value: forge.asn1.Asn1[]) =>
      asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, value);
    const octetString = (value: Buffer) =>
      asn1.create(
        asn1.Class.UNIVERSAL,
        asn1.Type.OCTETSTRING,
        false,
        value.toString('binary'),
      );
    const oid = (value: string) =>
      asn1.create(
        asn1.Class.UNIVERSAL,
        asn1.Type.OID,
        false,
        asn1.oidToDer(value).getBytes(),
      );

    // CertID: hashes of the issuer's name (as encoded in the certificate)
    // and of the issuer's public key BIT STRING value, plus the serial.
    const certId = sequence([
      sequence([
        oid(OID_SHA1),
        asn1.create(asn1.Class.UNIVERSAL, asn1.Type.NULL, false, ''),
      ]),
      octetString(hash('sha1', context.cert.issuer.raw)),
      octetString(hash('sha1', context.issuerFields.publicKeyBits)),
      asn1.create(
        asn1.Class.UNIVERSAL,
        asn1.Type.INTEGER,
        false,
        context.cert.serialBytes.toString('binary'),
      ),
    ]);

    const nonceExtension = sequence([
      oid(OID_OCSP_NONCE),
      octetString(
        Buffer.from(
          asn1.toDer(octetString(context.nonce)).getBytes(),
          'binary',
        ),
      ),
    ]);

    const tbsRequest = sequence([
      sequence([sequence([certId])]), // requestList: one Request
      // requestExtensions [2] EXPLICIT Extensions
      asn1.create(asn1.Class.CONTEXT_SPECIFIC, 2, true, [
        sequence([nonceExtension]),
      ]),
    ]);

    return Buffer.from(asn1.toDer(sequence([tbsRequest])).getBytes(), 'binary');
  }

  /**
   * Send OCSP request via HTTP POST
   */
  private async sendOcspRequest(
    ocspUrl: string,
    requestBuffer: Buffer,
    timeout: number,
  ): Promise<Buffer> {
    try {
      this.logger.debug(`Sending OCSP request to ${ocspUrl}`);

      const response = await firstValueFrom(
        this.httpService.post(ocspUrl, requestBuffer, {
          headers: {
            'Content-Type': 'application/ocsp-request',
            Accept: 'application/ocsp-response',
          },
          responseType: 'arraybuffer',
          timeout,
        }),
      );

      return Buffer.from(response.data);
    } catch (error) {
      this.logger.error(`OCSP request failed: ${error.message}`);
      throw error;
    }
  }

  /**
   * Parse and verify an OCSPResponse (RFC 6960, 4.2). Throws when the body
   * is not DER at all (e.g. an HTML error page, worth a retry); any response
   * that can't be trusted is UNKNOWN.
   */
  private parseOcspResponse(context: OcspContext): OcspValidationResult {
    let response: DerNode;
    try {
      response = parseDer(context.rawData);
    } catch (error) {
      throw new Error(`Malformed OCSP response: ${error.message}`);
    }

    try {
      return this.interpretResponse(response, context);
    } catch (error) {
      const reason =
        error instanceof UntrustedOcspResponse
          ? error.message
          : `Malformed OCSP response: ${error.message}`;
      return this.unknown(context.responderUrl, context.rawData, reason);
    }
  }

  private interpretResponse(
    response: DerNode,
    context: OcspContext,
  ): OcspValidationResult {
    // OCSPResponse ::= SEQUENCE { responseStatus, responseBytes [0] EXPLICIT }
    const [statusNode, responseBytesNode] = childrenOf(
      expectTag(response, TAG.SEQUENCE),
    );
    const responseStatus = expectTag(statusNode, TAG.ENUMERATED).content[0];
    if (responseStatus !== 0) {
      throw new UntrustedOcspResponse(
        `OCSP responder error (responseStatus ${responseStatus})`,
      );
    }

    // ResponseBytes ::= SEQUENCE { responseType, response OCTET STRING }
    const [typeNode, bytesNode] = childrenOf(
      expectTag(
        childrenOf(expectTag(responseBytesNode, contextTag(0, true)))[0],
        TAG.SEQUENCE,
      ),
    );
    if (readOid(typeNode) !== OID_OCSP_BASIC) {
      throw new UntrustedOcspResponse('Unsupported OCSP response type');
    }

    // BasicOCSPResponse ::= SEQUENCE { tbsResponseData, signatureAlgorithm,
    //   signature, certs [0] EXPLICIT SEQUENCE OF Certificate OPTIONAL }
    const basic = readSignedStructure(
      parseDer(expectTag(bytesNode, TAG.OCTET_STRING).content),
    );
    const now = new Date();
    this.verifyResponder(basic, context.issuer, now);

    // ResponseData ::= SEQUENCE { version [0] EXPLICIT DEFAULT v1,
    //   responderID, producedAt, responses, responseExtensions [1] EXPLICIT }
    const data = childrenOf(basic.tbs);
    const fields = data[0].tag === contextTag(0, true) ? data.slice(1) : data;
    const [, , responsesNode, extensionsNode] = fields;

    const nonceMatched = this.checkNonce(extensionsNode, context.nonce);

    const single = childrenOf(expectTag(responsesNode, TAG.SEQUENCE)).find(
      (candidate) => this.matchesCertId(candidate, context),
    );
    if (!single) {
      throw new UntrustedOcspResponse(
        'OCSP response does not cover this certificate',
      );
    }

    // SingleResponse ::= SEQUENCE { certID, certStatus, thisUpdate,
    //   nextUpdate [0] EXPLICIT OPTIONAL, singleExtensions [1] EXPLICIT }
    const [, statusChoice, thisUpdateNode, ...optional] = childrenOf(single);
    const thisUpdate = readTime(thisUpdateNode);
    const nextUpdateNode = optional.find(
      (node) => node.tag === contextTag(0, true),
    );
    const nextUpdate = nextUpdateNode
      ? readTime(childrenOf(nextUpdateNode)[0])
      : undefined;
    this.checkFreshness(thisUpdate, nextUpdate, nonceMatched, now);

    const base = {
      thisUpdate,
      nextUpdate,
      responderUrl: context.responderUrl,
      rawData: context.rawData,
      certificateSerialNumber: context.cert.serialHex,
    };

    if (statusChoice.tag === contextTag(0, false)) {
      return { ...base, status: OcspStatus.GOOD };
    }
    if (statusChoice.tag === contextTag(1, true)) {
      // RevokedInfo ::= SEQUENCE { revocationTime,
      //   revocationReason [0] EXPLICIT CRLReason OPTIONAL }
      const [timeNode, reasonNode] = childrenOf(statusChoice);
      const reasonCode = reasonNode
        ? expectTag(childrenOf(reasonNode)[0], TAG.ENUMERATED).content[0]
        : 0;
      return {
        ...base,
        status: OcspStatus.REVOKED,
        revocationDate: readTime(timeNode),
        revocationReason: revocationReasonFromCode(reasonCode),
      };
    }
    return {
      ...base,
      status: OcspStatus.UNKNOWN,
      failureReason: 'Responder does not know this certificate',
    };
  }

  /**
   * The response must be signed by the issuer itself or by a responder
   * certificate issued by it for id-kp-OCSPSigning (RFC 6960, 4.2.2.2).
   */
  private verifyResponder(
    basic: ReturnType<typeof readSignedStructure>,
    issuer: X509Certificate,
    now: Date,
  ): void {
    const certsNode = basic.rest.find(
      (node) => node.tag === contextTag(0, true),
    );
    const embedded = certsNode
      ? childrenOf(expectTag(childrenOf(certsNode)[0], TAG.SEQUENCE)).map(
          (node) => new X509Certificate(node.raw),
        )
      : [];

    const delegated = embedded.filter(
      (cert) =>
        isIssuedBy(cert, issuer) &&
        (cert.keyUsage ?? []).includes(OID_KP_OCSP_SIGNING) &&
        isValidAt(cert, now),
    );

    const trusted = [issuer, ...delegated].some((cert) =>
      verifySignedStructure(basic, cert.publicKey),
    );
    if (!trusted) {
      throw new UntrustedOcspResponse(
        'OCSP response is not signed by the issuer or an authorized responder',
      );
    }
  }

  /** CertID names this certificate: same serial and the same issuer. */
  private matchesCertId(single: DerNode, context: OcspContext): boolean {
    const [certId] = childrenOf(expectTag(single, TAG.SEQUENCE));
    const [algorithm, nameHash, keyHash, serial] = childrenOf(
      expectTag(certId, TAG.SEQUENCE),
    );
    const digest = HASH_ALGORITHMS[readOid(childrenOf(algorithm)[0])];
    return (
      !!digest &&
      readIntegerHex(serial) === context.cert.serialHex &&
      expectTag(nameHash, TAG.OCTET_STRING).content.equals(
        hash(digest, context.cert.issuer.raw),
      ) &&
      expectTag(keyHash, TAG.OCTET_STRING).content.equals(
        hash(digest, context.issuerFields.publicKeyBits),
      )
    );
  }

  /**
   * A nonce in the response must be ours. Responders may ignore the nonce
   * (pre-produced responses); then freshness rests on the update times.
   */
  private checkNonce(extensionsNode: DerNode | undefined, nonce: Buffer) {
    if (!extensionsNode || extensionsNode.tag !== contextTag(1, true)) {
      return false;
    }
    const extension = readExtensions(childrenOf(extensionsNode)[0]).find(
      (ext) => ext.oid === OID_OCSP_NONCE,
    );
    if (!extension) return false;

    // RFC 8954: the extension value is an OCTET STRING holding the nonce;
    // some responders echo the bare bytes.
    let echoed = extension.value;
    try {
      echoed = expectTag(parseDer(extension.value), TAG.OCTET_STRING).content;
    } catch {
      // bare nonce
    }
    if (!echoed.equals(nonce)) {
      throw new UntrustedOcspResponse('OCSP nonce does not match the request');
    }
    return true;
  }

  private checkFreshness(
    thisUpdate: Date,
    nextUpdate: Date | undefined,
    nonceMatched: boolean,
    now: Date,
  ): void {
    if (thisUpdate.getTime() > now.getTime() + CLOCK_SKEW_MS) {
      throw new UntrustedOcspResponse('OCSP thisUpdate is in the future');
    }
    if (nextUpdate && nextUpdate.getTime() < now.getTime() - CLOCK_SKEW_MS) {
      throw new UntrustedOcspResponse('OCSP response is stale (nextUpdate)');
    }
    if (
      !nextUpdate &&
      !nonceMatched &&
      thisUpdate.getTime() <
        now.getTime() - MAX_AGE_WITHOUT_NEXT_UPDATE_MS - CLOCK_SKEW_MS
    ) {
      throw new UntrustedOcspResponse('OCSP response is stale (thisUpdate)');
    }
  }

  private unknown(
    responderUrl: string,
    rawData: Buffer,
    failureReason: string,
  ): OcspValidationResult {
    this.logger.warn(`OCSP status unknown: ${failureReason}`);
    return {
      status: OcspStatus.UNKNOWN,
      thisUpdate: new Date(),
      responderUrl,
      rawData,
      failureReason,
    };
  }
}
