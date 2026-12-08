import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import * as forge from 'node-forge';
import { firstValueFrom } from 'rxjs';
import { CertificateChain } from '../types/revocation.types';
import { getConfigFlag } from '../../../../../shared/utils/config-flag';

/**
 * Service for extracting certificate chains from P12 files
 * and downloading root certificates for PAdES-LTV
 */
@Injectable()
export class CertificateChainExtractorService {
  private readonly logger = new Logger(CertificateChainExtractorService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {}

  /**
   * Extract complete certificate chain from P12/PFX file
   * Returns all certificates in DER format for embedding in PDF DSS
   *
   * @param p12Buffer - P12/PFX certificate buffer
   * @param password - Certificate password
   * @returns Complete certificate chain in DER format
   */
  public async extractChain(
    p12Buffer: Buffer,
    password: string,
  ): Promise<CertificateChain> {
    try {
      this.logger.log('Extracting certificate chain from P12');

      // Parse P12 file
      const p12Der = forge.util.decode64(p12Buffer.toString('base64'));
      const p12Asn1 = forge.asn1.fromDer(p12Der);
      const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password);

      // Get all certificate bags
      const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
      const bags = certBags[forge.pki.oids.certBag] || [];

      if (bags.length === 0) {
        throw new Error('No certificates found in P12');
      }

      this.logger.debug(`Found ${bags.length} certificate(s) in P12`);

      // First certificate is the end entity (signer)
      const endEntityCert = bags[0].cert;
      if (!endEntityCert) {
        throw new Error('End entity certificate not found');
      }

      // Convert end entity certificate to DER
      const endEntityCertAsn1 = forge.pki.certificateToAsn1(endEntityCert);
      const endEntityCertDer = forge.asn1.toDer(endEntityCertAsn1);
      const endEntityBuffer = Buffer.from(
        endEntityCertDer.getBytes(),
        'binary',
      );

      // Remaining certificates are intermediates
      const intermediateCerts: Buffer[] = [];
      for (let i = 1; i < bags.length; i++) {
        const cert = bags[i].cert;
        if (cert) {
          const certAsn1 = forge.pki.certificateToAsn1(cert);
          const certDer = forge.asn1.toDer(certAsn1);
          intermediateCerts.push(Buffer.from(certDer.getBytes(), 'binary'));
        }
      }

      this.logger.debug(
        `Extracted ${intermediateCerts.length} intermediate certificate(s)`,
      );

      // Attempt to download root certificate if enabled
      let rootCert: Buffer | undefined;
      const downloadRootCerts = getConfigFlag(
        this.configService,
        'DOWNLOAD_ROOT_CERTIFICATES',
        true,
      );

      if (downloadRootCerts) {
        try {
          // Extract AIA URLs from end entity or last intermediate
          const lastCert = bags[bags.length - 1].cert;
          if (lastCert) {
            const aiaUrls = this.extractAIAUrls(lastCert);
            if (aiaUrls.length > 0) {
              this.logger.debug(
                `Found ${aiaUrls.length} AIA URL(s), attempting to download root certificate`,
              );
              rootCert = await this.downloadRootCertificate(aiaUrls[0]);
            }
          }

          // Fallback to configured ICP-Brasil root certificate URL
          if (!rootCert) {
            const icpBrasilRootUrl = this.configService.get<string>(
              'ICP_BRASIL_ROOT_CERT_URL',
            );
            if (icpBrasilRootUrl) {
              this.logger.debug(
                `Downloading ICP-Brasil root certificate from ${icpBrasilRootUrl}`,
              );
              rootCert = await this.downloadRootCertificate(icpBrasilRootUrl);
            }
          }
        } catch (error) {
          this.logger.warn(
            `Failed to download root certificate: ${error.message}`,
          );
          // Continue without root certificate - not critical
        }
      }

      if (rootCert) {
        this.logger.debug('✅ Root certificate downloaded successfully');
      }

      return {
        endEntityCert: endEntityBuffer,
        intermediateCerts,
        rootCert,
      };
    } catch (error) {
      this.logger.error('Failed to extract certificate chain', error);
      throw error;
    }
  }

  /**
   * Extract Authority Information Access (AIA) URLs from certificate
   * These URLs point to issuer certificates
   *
   * @param cert - Certificate to extract AIA URLs from
   * @returns Array of AIA URLs
   */
  public extractAIAUrls(cert: forge.pki.Certificate): string[] {
    try {
      const aiaExtension = cert.extensions.find(
        (ext) =>
          ext.name === 'authorityInfoAccess' || ext.id === '1.3.6.1.5.5.7.1.1',
      );

      if (!aiaExtension || !aiaExtension.value) {
        return [];
      }

      const urls: string[] = [];
      const aiaValue = aiaExtension.value as string;

      // Extract HTTP/HTTPS URLs from AIA extension
      // AIA can contain both OCSP and CA Issuers URLs
      // We want CA Issuers for certificate download
      const urlMatches = aiaValue.match(
        /https?:\/\/[^\s,]+\.(?:crt|cer|der)/gi,
      );
      if (urlMatches) {
        urls.push(...urlMatches);
      }

      return urls;
    } catch (error) {
      this.logger.warn('Failed to extract AIA URLs', error);
      return [];
    }
  }

  /**
   * Download root certificate from URL
   * Supports both DER and PEM formats
   *
   * @param issuerUrl - URL to download certificate from
   * @returns Certificate in DER format
   */
  public async downloadRootCertificate(issuerUrl: string): Promise<Buffer> {
    try {
      this.logger.debug(`Downloading certificate from ${issuerUrl}`);

      const timeout = this.configService.get<number>(
        'ROOT_CERT_DOWNLOAD_TIMEOUT_MS',
        10000,
      );

      const response = await firstValueFrom(
        this.httpService.get(issuerUrl, {
          responseType: 'arraybuffer',
          timeout,
          headers: {
            'User-Agent': 'DocEra-PAdES-LTV/1.0',
          },
        }),
      );

      let certBuffer = Buffer.from(response.data);

      // Detect format and convert to DER if needed
      const certString = certBuffer.toString('utf8', 0, 100);

      if (certString.includes('BEGIN CERTIFICATE')) {
        // PEM format - convert to DER
        this.logger.debug('Certificate is in PEM format, converting to DER');
        const pemString = certBuffer.toString('utf8');
        const cert = forge.pki.certificateFromPem(pemString);
        const certAsn1 = forge.pki.certificateToAsn1(cert);
        const certDer = forge.asn1.toDer(certAsn1);
        certBuffer = Buffer.from(certDer.getBytes(), 'binary');
      } else {
        this.logger.debug('Certificate is in DER format');
      }

      this.logger.debug(
        `Downloaded certificate (${certBuffer.length} bytes) from ${issuerUrl}`,
      );

      return certBuffer;
    } catch (error) {
      this.logger.error(
        `Failed to download certificate from ${issuerUrl}`,
        error,
      );
      throw error;
    }
  }
}
