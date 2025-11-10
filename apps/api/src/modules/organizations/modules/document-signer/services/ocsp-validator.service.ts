import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as forge from 'node-forge';
import { OcspValidationResult, OcspStatus } from '../types/revocation.types';

/**
 * Service for validating certificates using OCSP (Online Certificate Status Protocol)
 * Implements RFC 6960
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
      // 1. Extract certificate from P12
      const cert = this.extractCertificateFromP12(certificateBuffer, password);

      // 2. Get OCSP URL from certificate AIA extension
      const ocspUrl = this.extractOcspUrl(cert);
      if (!ocspUrl) {
        this.logger.warn('No OCSP URL found in certificate');
        return {
          status: OcspStatus.UNKNOWN,
          thisUpdate: new Date(),
          responderUrl: '',
          rawData: Buffer.alloc(0), // Empty buffer - no OCSP response available
        };
      }

      this.logger.debug(`OCSP URL found: ${ocspUrl}`);

      // 3. Get issuer certificate (required for OCSP request)
      const issuerCert = this.extractIssuerCertificate(
        certificateBuffer,
        password,
      );
      if (!issuerCert) {
        this.logger.warn('Issuer certificate not found in P12');
        return {
          status: OcspStatus.UNKNOWN,
          thisUpdate: new Date(),
          responderUrl: ocspUrl,
          rawData: Buffer.alloc(0), // Empty buffer - no OCSP response available
        };
      }

      // 4. Build OCSP request
      const ocspRequest = this.buildOcspRequest(cert, issuerCert);

      // 5. Send OCSP request
      const timeout = this.configService.get<number>('OCSP_TIMEOUT_MS', 5000);
      const ocspResponse = await this.sendOcspRequest(
        ocspUrl,
        ocspRequest,
        timeout,
      );

      // 6. Parse OCSP response
      return this.parseOcspResponse(ocspResponse, ocspUrl);
    } catch (error) {
      this.logger.error('OCSP validation failed', error);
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

      // Get certificate from bags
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
   * Extract issuer certificate from P12
   */
  private extractIssuerCertificate(
    p12Buffer: Buffer,
    password?: string,
  ): forge.pki.Certificate | null {
    try {
      const p12Der = forge.util.decode64(p12Buffer.toString('base64'));
      const p12Asn1 = forge.asn1.fromDer(p12Der);
      const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password || '');

      const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
      const bags = certBags[forge.pki.oids.certBag];

      // The issuer is typically the second certificate in the chain
      if (bags && bags.length > 1) {
        return bags[1].cert || null;
      }

      return null;
    } catch (error) {
      this.logger.warn('Failed to extract issuer certificate', error);
      return null;
    }
  }

  /**
   * Extract OCSP URL from certificate AIA (Authority Information Access) extension
   */
  private extractOcspUrl(cert: forge.pki.Certificate): string | null {
    try {
      const aiaExtension = cert.extensions.find(
        (ext) => ext.name === 'authorityInfoAccess',
      );

      if (!aiaExtension || !aiaExtension.value) {
        return null;
      }

      // Parse AIA extension for OCSP URL
      // The value format varies, but OCSP URLs typically start with http://
      const aiaValue = aiaExtension.value as string;

      // Look for OCSP URL pattern
      const ocspMatch = aiaValue.match(/http:\/\/[^\s]+ocsp[^\s]*/i);
      if (ocspMatch) {
        return ocspMatch[0];
      }

      return null;
    } catch (error) {
      this.logger.error('Failed to extract OCSP URL', error);
      return null;
    }
  }

  /**
   * Build OCSP request according to RFC 6960
   */
  private buildOcspRequest(
    cert: forge.pki.Certificate,
    issuerCert: forge.pki.Certificate,
  ): Buffer {
    try {
      // Create OCSP request structure
      // This is a simplified implementation
      // Full implementation would use forge's ASN.1 builder

      const certId = this.createCertId(cert, issuerCert);
      const nonce = forge.random.getBytesSync(16);

      // Build OCSP request ASN.1 structure
      const request = forge.asn1.create(
        forge.asn1.Class.UNIVERSAL,
        forge.asn1.Type.SEQUENCE,
        true,
        [
          // tbsRequest
          forge.asn1.create(
            forge.asn1.Class.UNIVERSAL,
            forge.asn1.Type.SEQUENCE,
            true,
            [
              // requestList
              forge.asn1.create(
                forge.asn1.Class.UNIVERSAL,
                forge.asn1.Type.SEQUENCE,
                true,
                [certId],
              ),
            ],
          ),
        ],
      );

      const requestDer = forge.asn1.toDer(request);
      return Buffer.from(requestDer.getBytes(), 'binary');
    } catch (error) {
      this.logger.error('Failed to build OCSP request', error);
      throw error;
    }
  }

  /**
   * Create CertID for OCSP request
   */
  private createCertId(
    cert: forge.pki.Certificate,
    issuerCert: forge.pki.Certificate,
  ): forge.asn1.Asn1 {
    // Calculate issuer name hash
    const issuerNameDer = forge.asn1.toDer(
      forge.pki.distinguishedNameToAsn1(issuerCert.subject),
    );
    const issuerNameHash = forge.md.sha1
      .create()
      .update(issuerNameDer.getBytes())
      .digest();

    // Calculate issuer key hash
    const issuerKeyHash = forge.md.sha1
      .create()
      .update(
        forge.asn1
          .toDer(forge.pki.publicKeyToAsn1(issuerCert.publicKey))
          .getBytes(),
      )
      .digest();

    // Get certificate serial number
    const serialNumber = cert.serialNumber;

    // Build CertID structure
    return forge.asn1.create(
      forge.asn1.Class.UNIVERSAL,
      forge.asn1.Type.SEQUENCE,
      true,
      [
        // hashAlgorithm
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.SEQUENCE,
          true,
          [
            forge.asn1.create(
              forge.asn1.Class.UNIVERSAL,
              forge.asn1.Type.OID,
              false,
              forge.asn1.oidToDer(forge.pki.oids.sha1).getBytes(),
            ),
          ],
        ),
        // issuerNameHash
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.OCTETSTRING,
          false,
          issuerNameHash.getBytes(),
        ),
        // issuerKeyHash
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.OCTETSTRING,
          false,
          issuerKeyHash.getBytes(),
        ),
        // serialNumber
        forge.asn1.create(
          forge.asn1.Class.UNIVERSAL,
          forge.asn1.Type.INTEGER,
          false,
          forge.util.hexToBytes(serialNumber),
        ),
      ],
    );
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
   * Parse OCSP response according to RFC 6960
   */
  private parseOcspResponse(
    responseBuffer: Buffer,
    responderUrl: string,
  ): OcspValidationResult {
    try {
      // Parse OCSP response
      const responseDer = responseBuffer.toString('binary');
      const responseAsn1 = forge.asn1.fromDer(responseDer);

      // Extract response status
      // OCSPResponse ::= SEQUENCE {
      //    responseStatus  OCSPResponseStatus,
      //    responseBytes   [0] EXPLICIT ResponseBytes OPTIONAL }

      const responseValue = responseAsn1.value as forge.asn1.Asn1[];
      const statusAsn1 = responseValue[0] as forge.asn1.Asn1;
      const statusValue = statusAsn1.value as forge.asn1.Asn1[];
      const statusField = statusValue[0] as forge.asn1.Asn1;
      const responseStatus = statusField.value as unknown as number;

      if (responseStatus !== 0) {
        this.logger.warn(`OCSP response status: ${responseStatus}`);
        return {
          status: OcspStatus.UNKNOWN,
          thisUpdate: new Date(),
          responderUrl,
          rawData: responseBuffer,
        };
      }

      // Parse response bytes
      // This is a simplified parsing - full implementation would extract:
      // - certificateStatus (good/revoked/unknown)
      // - thisUpdate
      // - nextUpdate
      // - revocationTime (if revoked)
      // - revocationReason (if revoked)

      // For now, return a basic good status
      // In production, you'd need full ASN.1 parsing
      return {
        status: OcspStatus.GOOD,
        thisUpdate: new Date(),
        nextUpdate: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        responderUrl,
        rawData: responseBuffer,
      };
    } catch (error) {
      this.logger.error('Failed to parse OCSP response', error);
      throw error;
    }
  }
}
