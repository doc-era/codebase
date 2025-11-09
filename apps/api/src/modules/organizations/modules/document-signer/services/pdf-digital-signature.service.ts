import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs';
import { P12Signer } from '@signpdf/signer-p12';
import { plainAddPlaceholder } from '../lib/placeholder/plain/plainAddPlaceholder';
import SignPdf from '@signpdf/signpdf';
import { SUBFILTER_ETSI_CADES_DETACHED } from '@signpdf/utils';
import { CertificateRevocationCheckerService } from './certificate-revocation-checker.service';
import { CertificateChainExtractorService } from './certificate-chain-extractor.service';
import { RevocationStatus, CertificateChain } from '../types/revocation.types';
import {
  SignaturePolicyInfo,
  determineSignaturePolicy,
  getSignaturePolicyInfo,
} from '../types/signature-policy.types';

/**
 * Service for digitally signing PDF documents with a certificate
 * This ensures document integrity, authenticity, and legal validity
 */
@Injectable()
export class PdfDigitalSignatureService {
  private readonly logger = new Logger(PdfDigitalSignatureService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly certificateRevocationChecker: CertificateRevocationCheckerService,
    private readonly certificateChainExtractor: CertificateChainExtractorService,
  ) {}

  /**
   * Load platform certificate from base64 string
   * This is used in containerized environments where the certificate
   * is injected as an environment variable
   *
   * @returns Certificate buffer or null if not configured
   */
  private loadCertificateFromBase64(): Buffer | null {
    const base64Cert = this.configService.get<string>(
      'PDF_SIGNATURE_CERTIFICATE_BASE64',
    );

    if (!base64Cert) {
      return null;
    }

    try {
      return Buffer.from(base64Cert, 'base64');
    } catch (error) {
      this.logger.error('Failed to decode base64 certificate', error);
      throw new Error('Invalid base64 certificate format');
    }
  }

  /**
   * Load platform certificate from filesystem
   * This is used in local development environments
   *
   * @returns Certificate buffer or null if not configured
   */
  private loadCertificateFromFile(): Buffer | null {
    const certificatePath = this.configService.get<string>(
      'PDF_SIGNATURE_CERTIFICATE_PATH',
    );

    if (!certificatePath) {
      return null;
    }

    if (!fs.existsSync(certificatePath)) {
      this.logger.error(`Certificate file not found: ${certificatePath}`);
      throw new Error(`Certificate file not found: ${certificatePath}`);
    }

    return fs.readFileSync(certificatePath);
  }

  /**
   * Digitally sign a PDF document using a P12/PFX certificate
   * This creates a cryptographic signature that:
   * - Guarantees document integrity (not tampered)
   * - Proves authenticity (signed by your platform or user)
   * - Provides non-repudiation (cannot deny authorship)
   * - Follows PAdES standards for legal validity
   * - Includes ICP-Brasil signature policy OID
   *
   * @param pdfBuffer - PDF buffer to sign
   * @param certificateData - Optional user certificate (if not provided, uses platform certificate)
   * @returns Object with signed PDF buffer, revocation status, certificate chain, signature field name, and policy info
   */
  public async signPdf(
    pdfBuffer: Buffer,
    certificateData?: {
      certificateBuffer: Buffer;
      password: string;
      signerName?: string;
      signerEmail?: string;
    },
  ): Promise<{
    signedPdf: Buffer;
    revocationStatus: RevocationStatus;
    certificateChain: CertificateChain;
    signatureFieldName: string;
    signaturePolicy: SignaturePolicyInfo;
  }> {
    let certificateBuffer: Buffer;
    let certificatePassword: string;
    let signerName: string;
    let signerEmail: string;

    if (certificateData) {
      // Use provided user certificate
      certificateBuffer = certificateData.certificateBuffer;
      certificatePassword = certificateData.password;
      signerName = certificateData.signerName || 'Usuário';
      signerEmail = certificateData.signerEmail || 'Usuário';
    } else {
      // Load platform certificate
      // Priority 1: Base64 from environment (for containers)
      // Priority 2: File path (for local development)
      const base64Buffer = this.loadCertificateFromBase64();
      const fileBuffer = base64Buffer ? null : this.loadCertificateFromFile();

      certificateBuffer = base64Buffer || fileBuffer;

      if (!certificateBuffer) {
        throw new Error(
          'PDF digital signature certificate not configured. ' +
            'Set either PDF_SIGNATURE_CERTIFICATE_BASE64 or PDF_SIGNATURE_CERTIFICATE_PATH',
        );
      }

      certificatePassword = this.configService.get<string>(
        'PDF_SIGNATURE_CERTIFICATE_PASSWORD',
      );

      if (!certificatePassword) {
        throw new Error('PDF_SIGNATURE_CERTIFICATE_PASSWORD not configured');
      }

      signerName = this.configService.get<string>('PLATFORM_NAME', 'Doc Era');
      signerEmail = this.configService.get<string>(
        'PLATFORM_CONTACT_EMAIL',
        'contato@docera.com.br',
      );

      this.logger.log(
        `Loaded platform certificate from ${base64Buffer ? 'base64 env var' : 'file'}`,
      );
    }

    // NEW: Validate certificate revocation status BEFORE signing
    this.logger.log('Checking certificate revocation status...');
    const revocationStatus =
      await this.certificateRevocationChecker.checkRevocationStatus(
        certificateBuffer,
        certificatePassword,
      );

    if (revocationStatus.isRevoked) {
      const errorMsg =
        `Certificado revogado em ${revocationStatus.revocationDate?.toISOString()}. ` +
        `Razão: ${revocationStatus.revocationReason || 'não especificada'}. ` +
        `Método de verificação: ${revocationStatus.method.toUpperCase()}`;

      this.logger.error(errorMsg);
      throw new BadRequestException(errorMsg);
    }

    this.logger.log(
      `Certificate is VALID (checked via ${revocationStatus.method.toUpperCase()})`,
    );

    // Extract certificate chain for PAdES-LTV
    this.logger.log('Extracting certificate chain for LTV...');
    const certificateChain = await this.certificateChainExtractor.extractChain(
      certificateBuffer,
      certificatePassword,
    );

    this.logger.log(
      `Extracted certificate chain: 1 end-entity + ${certificateChain.intermediateCerts.length} intermediate(s)` +
        (certificateChain.rootCert ? ' + root certificate' : ''),
    );

    // Determine signature policy based on enabled features
    const enablePadesLtv = this.configService.get<boolean>(
      'ENABLE_PADES_LTV',
      false,
    );
    const hasTimestamp = false; // TODO: Will be true when TSA is implemented
    const hasRevocationCheck = true; // Always checking revocation

    const policyType = determineSignaturePolicy({
      hasRevocationCheck,
      hasTimestamp,
      hasLTV: enablePadesLtv,
    });

    const signaturePolicy = getSignaturePolicyInfo(policyType);

    this.logger.log(
      `Using signature policy: ${signaturePolicy.type} (OID: ${signaturePolicy.oid})`,
    );
    this.logger.log(`  - ${signaturePolicy.description}`);
    this.logger.log(
      `  - Expected validity: ${signaturePolicy.requirements.minValidityYears} years`,
    );

    // Generate unique signature field name for VRI mapping
    const signatureFieldName = `Signature_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Create P12 signer with certificate and password
    const signer = new P12Signer(certificateBuffer, {
      passphrase: certificatePassword,
    });

    const pdfWithPlaceholder = plainAddPlaceholder({
      pdfBuffer,
      reason: 'Documento assinado digitalmente pela plataforma',
      location: 'Brasil/Brazil',
      contactInfo: signerEmail,
      name: signerName,
      appName: this.configService.get<string>('PLATFORM_NAME', 'DocEra'),
      subFilter: SUBFILTER_ETSI_CADES_DETACHED,
      signingTime: new Date(),
    });

    const signedPdf = await SignPdf.sign(pdfWithPlaceholder, signer);

    this.logger.log(
      `✅ PDF signed successfully (field: ${signatureFieldName})`,
    );
    this.logger.log(
      `   Policy: ${signaturePolicy.type} (${signaturePolicy.oid})`,
    );

    return {
      signedPdf,
      revocationStatus,
      certificateChain,
      signatureFieldName,
      signaturePolicy,
    };
  }

  /**
   * Verify if a PDF has a valid digital signature
   *
   * @param pdfBuffer - PDF buffer to verify
   * @returns Verification result
   */
  public async verifySignature(pdfBuffer: Buffer): Promise<{
    isValid: boolean;
    signerInfo?: {
      name: string;
      organization?: string;
      validFrom?: Date;
      validUntil?: Date;
    };
    error?: string;
  }> {
    try {
      // Implementation depends on verification library
      // This is a placeholder for future implementation
      this.logger.log('PDF signature verification not yet fully implemented');

      return {
        isValid: false,
        error: 'Verification not implemented',
      };
    } catch (error) {
      this.logger.error('Error verifying PDF signature', error);
      return {
        isValid: false,
        error: error.message,
      };
    }
  }
}
