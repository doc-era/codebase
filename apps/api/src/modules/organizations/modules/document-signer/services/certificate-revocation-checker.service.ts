import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as forge from 'node-forge';
import { OcspValidatorService } from './ocsp-validator.service';
import { CrlValidatorService } from './crl-validator.service';
import {
  RevocationStatus,
  OcspStatus,
  RevocationCheckConfig,
} from '../types/revocation.types';

/**
 * Orchestrator service for certificate revocation checking
 * Implements OCSP → CRL fallback strategy
 */
@Injectable()
export class CertificateRevocationCheckerService {
  private readonly logger = new Logger(
    CertificateRevocationCheckerService.name,
  );

  constructor(
    private readonly configService: ConfigService,
    private readonly ocspValidator: OcspValidatorService,
    private readonly crlValidator: CrlValidatorService,
  ) {}

  /**
   * Check certificate revocation status using OCSP (primary) and CRL (fallback)
   *
   * @param certificateBuffer - P12/PFX certificate buffer
   * @param password - Optional certificate password
   * @returns Unified revocation status
   */
  public async checkRevocationStatus(
    certificateBuffer: Buffer,
    password?: string,
  ): Promise<RevocationStatus> {
    const config = this.getConfig();
    const certInfo = this.extractCertificateInfo(certificateBuffer, password);

    this.logger.log(
      `Checking revocation status for certificate ${certInfo.serialNumber}`,
    );

    // Check if revocation checking is enabled
    const enabled =
      this.configService.get<string>('ENABLE_REVOCATION_CHECK', 'false') ===
      'true';

    if (!enabled) {
      this.logger.warn('Revocation checking is DISABLED');
      return {
        isRevoked: false,
        checkedAt: new Date(),
        method: 'ocsp',
        certificateSerialNumber: certInfo.serialNumber,
        issuerName: certInfo.issuerName,
      };
    }

    // Try OCSP first (faster: ~200ms)
    if (config.enableOcsp && certInfo.ocspUrls.length > 0) {
      try {
        const ocspResult = await this.tryOcspValidation(
          certificateBuffer,
          certInfo,
          config,
          password,
        );

        if (ocspResult) {
          return ocspResult;
        }
      } catch (error) {
        this.logger.warn(
          `OCSP validation failed: ${error.message}. Falling back to CRL`,
        );
      }
    } else {
      this.logger.warn('OCSP disabled or no OCSP URLs found, skipping to CRL');
    }

    // Fallback to CRL (slower: ~2-5s)
    if (config.enableCrl && certInfo.crlUrls.length > 0) {
      try {
        const crlResult = await this.tryCrlValidation(
          certificateBuffer,
          certInfo,
          config,
          password,
        );

        if (crlResult) {
          return crlResult;
        }
      } catch (error) {
        this.logger.error(`CRL validation failed: ${error.message}`);

        if (config.blockOnFailure) {
          throw new Error(
            'Unable to verify certificate revocation status. ' +
              'Both OCSP and CRL validation failed.',
          );
        }
      }
    } else {
      this.logger.warn('CRL disabled or no CRL URLs found');
    }

    // If we reach here, both methods failed or were unavailable
    if (config.blockOnFailure) {
      throw new Error(
        'Unable to verify certificate revocation status. ' +
          'No revocation information available.',
      );
    }

    // Allow signature but log warning
    this.logger.warn(
      'Revocation check failed but BLOCK_ON_REVOCATION_CHECK_FAILURE is false. ' +
        'Allowing signature to proceed.',
    );

    return {
      isRevoked: false,
      checkedAt: new Date(),
      method: 'ocsp',
      certificateSerialNumber: certInfo.serialNumber,
      issuerName: certInfo.issuerName,
    };
  }

  /**
   * Try OCSP validation with retries
   */
  private async tryOcspValidation(
    certificateBuffer: Buffer,
    certInfo: { serialNumber: string; issuerName: string },
    config: RevocationCheckConfig,
    password?: string,
  ): Promise<RevocationStatus | null> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
      try {
        this.logger.debug(
          `OCSP validation attempt ${attempt}/${config.maxRetries}`,
        );

        const ocspResult = await this.ocspValidator.validateCertificate(
          certificateBuffer,
          password,
        );

        // Check if we got a definitive answer
        if (ocspResult.status === OcspStatus.UNKNOWN) {
          this.logger.warn('OCSP returned UNKNOWN status');
          return null;
        }

        const isRevoked = ocspResult.status === OcspStatus.REVOKED;

        if (isRevoked) {
          this.logger.error(
            `Certificate ${certInfo.serialNumber} is REVOKED (via OCSP)`,
          );
        } else {
          this.logger.debug(
            `Certificate ${certInfo.serialNumber} is VALID (via OCSP)`,
          );
        }

        return {
          isRevoked,
          revocationDate: ocspResult.revocationDate,
          revocationReason: ocspResult.revocationReason,
          checkedAt: new Date(),
          method: 'ocsp',
          responderUrl: ocspResult.responderUrl,
          rawData: ocspResult.rawData,
          certificateSerialNumber: certInfo.serialNumber,
          issuerName: certInfo.issuerName,
        };
      } catch (error) {
        lastError = error;
        this.logger.warn(`OCSP attempt ${attempt} failed: ${error.message}`);

        // Wait before retry (exponential backoff)
        if (attempt < config.maxRetries) {
          await this.sleep(Math.pow(2, attempt) * 1000);
        }
      }
    }

    throw lastError || new Error('OCSP validation failed');
  }

  /**
   * Try CRL validation with retries
   */
  private async tryCrlValidation(
    certificateBuffer: Buffer,
    certInfo: { serialNumber: string; issuerName: string },
    config: RevocationCheckConfig,
    password?: string,
  ): Promise<RevocationStatus | null> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
      try {
        this.logger.debug(
          `CRL validation attempt ${attempt}/${config.maxRetries}`,
        );

        const crlResult = await this.crlValidator.validateCertificate(
          certificateBuffer,
          password,
        );

        if (crlResult.isRevoked) {
          this.logger.error(
            `Certificate ${certInfo.serialNumber} is REVOKED (via CRL)`,
          );
        } else {
          this.logger.debug(
            `Certificate ${certInfo.serialNumber} is VALID (via CRL)`,
          );
        }

        return {
          isRevoked: crlResult.isRevoked,
          revocationDate: crlResult.revocationDate,
          revocationReason: crlResult.revocationReason,
          checkedAt: new Date(),
          method: 'crl',
          crlUrl: crlResult.crlUrl,
          rawData: crlResult.rawData,
          certificateSerialNumber: certInfo.serialNumber,
          issuerName: certInfo.issuerName,
        };
      } catch (error) {
        lastError = error;
        this.logger.warn(`CRL attempt ${attempt} failed: ${error.message}`);

        // Wait before retry (exponential backoff)
        if (attempt < config.maxRetries) {
          await this.sleep(Math.pow(2, attempt) * 1000);
        }
      }
    }

    throw lastError || new Error('CRL validation failed');
  }

  /**
   * Extract certificate information for logging and validation
   */
  private extractCertificateInfo(
    certificateBuffer: Buffer,
    password?: string,
  ): {
    serialNumber: string;
    issuerName: string;
    subjectName: string;
    ocspUrls: string[];
    crlUrls: string[];
  } {
    try {
      const p12Der = forge.util.decode64(certificateBuffer.toString('base64'));
      const p12Asn1 = forge.asn1.fromDer(p12Der);
      const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, false, password || '');

      const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
      const certBag = certBags[forge.pki.oids.certBag]?.[0];

      if (!certBag || !certBag.cert) {
        throw new Error('No certificate found in P12');
      }

      const cert = certBag.cert;

      // Extract OCSP URLs
      const ocspUrls: string[] = [];
      const aiaExtension = cert.extensions.find(
        (ext) => ext.name === 'authorityInfoAccess',
      );
      if (aiaExtension && aiaExtension.value) {
        const matches = (aiaExtension.value as string).match(
          /http:\/\/[^\s]+ocsp[^\s]*/gi,
        );
        if (matches) {
          ocspUrls.push(...matches);
        }
      }

      // Extract CRL URLs
      const crlUrls: string[] = [];
      const cdpExtension = cert.extensions.find(
        (ext) => ext.name === 'cRLDistributionPoints',
      );
      if (cdpExtension && cdpExtension.value) {
        const matches = (cdpExtension.value as string).match(
          /http:\/\/[^\s,]+\.crl/gi,
        );
        if (matches) {
          crlUrls.push(...matches);
        }
      }

      return {
        serialNumber: cert.serialNumber,
        issuerName: cert.issuer.getField('CN')?.value || 'Unknown',
        subjectName: cert.subject.getField('CN')?.value || 'Unknown',
        ocspUrls,
        crlUrls,
      };
    } catch (error) {
      this.logger.error('Failed to extract certificate info', error);
      throw error;
    }
  }

  /**
   * Get revocation check configuration
   */
  private getConfig(): RevocationCheckConfig {
    return {
      enableOcsp:
        this.configService.get<string>('ENABLE_OCSP_CHECK', 'true') === 'true',
      enableCrl:
        this.configService.get<string>('ENABLE_CRL_CHECK', 'true') === 'true',
      ocspTimeoutMs: this.configService.get<number>('OCSP_TIMEOUT_MS', 5000),
      crlTimeoutMs: this.configService.get<number>('CRL_TIMEOUT_MS', 15000),
      enableCrlCache:
        this.configService.get<string>('CRL_CACHE_ENABLED', 'true') === 'true',
      blockOnFailure:
        this.configService.get<string>(
          'BLOCK_ON_REVOCATION_CHECK_FAILURE',
          'true',
        ) === 'true',
      maxRetries: this.configService.get<number>(
        'REVOCATION_CHECK_MAX_RETRIES',
        2,
      ),
    };
  }

  /**
   * Sleep helper for retries
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
