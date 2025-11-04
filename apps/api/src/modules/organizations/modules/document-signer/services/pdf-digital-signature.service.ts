import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs';
import { P12Signer } from '@signpdf/signer-p12';
import { plainAddPlaceholder } from '@signpdf/placeholder-plain';
import SignPdf from '@signpdf/signpdf';
import { SUBFILTER_ETSI_CADES_DETACHED } from '@signpdf/utils';
/**
 * Service for digitally signing PDF documents with a certificate
 * This ensures document integrity, authenticity, and legal validity
 */
@Injectable()
export class PdfDigitalSignatureService {
  private readonly logger = new Logger(PdfDigitalSignatureService.name);

  constructor(private readonly configService: ConfigService) {}

  /**
   * Digitally sign a PDF document using a P12/PFX certificate
   * This creates a cryptographic signature that:
   * - Guarantees document integrity (not tampered)
   * - Proves authenticity (signed by your platform or user)
   * - Provides non-repudiation (cannot deny authorship)
   * - Follows PAdES standards for legal validity
   *
   * @param pdfBuffer - PDF buffer to sign
   * @param certificateData - Optional user certificate (if not provided, uses platform certificate)
   * @returns Digitally signed PDF buffer
   */
  public async signPdf(
    pdfBuffer: Buffer,
    certificateData?: {
      certificateBuffer: Buffer;
      password: string;
      signerName?: string;
      signerEmail?: string;
    },
  ): Promise<Buffer> {
    let certificateBuffer: Buffer;
    let certificatePassword: string;
    let signerName: string;
    let signerEmail: string;

    if (certificateData) {
      certificateBuffer = certificateData.certificateBuffer;
      certificatePassword = certificateData.password;
      signerName = certificateData.signerName || 'Usuário';
      signerEmail = certificateData.signerEmail || 'Usuário';
    } else {
      const certificatePath = this.configService.get<string>(
        'PDF_SIGNATURE_CERTIFICATE_PATH',
      );
      const platformPassword = this.configService.get<string>(
        'PDF_SIGNATURE_CERTIFICATE_PASSWORD',
      );

      if (!certificatePath || !platformPassword) {
        throw new Error('PDF digital signature certificate not configured');
      }

      certificateBuffer = fs.readFileSync(certificatePath);
      certificatePassword = platformPassword;
      signerName = this.configService.get<string>('PLATFORM_NAME', 'Doc Era');
      signerEmail = this.configService.get<string>(
        'PLATFORM_CONTACT_EMAIL',
        'contato@docera.com.br',
      );
    }

    // Create P12 signer with certificate and password
    const signer = new P12Signer(certificateBuffer, {
      passphrase: certificatePassword,
    });

    const pdfWithPlaceholder = plainAddPlaceholder({
      pdfBuffer,
      reason: 'Documento assinado digitalmente pela plataforma',
      location: 'BrasiliaBrazil',
      contactInfo: signerEmail,
      name: signerName,
      appName: this.configService.get<string>('PLATFORM_NAME', 'DocEra'),
      subFilter: SUBFILTER_ETSI_CADES_DETACHED,
      signingTime: new Date(),
    });

    return SignPdf.sign(pdfWithPlaceholder, signer);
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
