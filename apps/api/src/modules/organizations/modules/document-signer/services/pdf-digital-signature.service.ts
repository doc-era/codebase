import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs';
import { P12Signer } from '@signpdf/signer-p12';
import SignPdf from '@signpdf/signpdf';
import { pdflibAddPlaceholder } from '@signpdf/placeholder-pdf-lib';
import { PDFDocument } from 'pdf-lib';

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
   * - Proves authenticity (signed by your platform)
   * - Provides non-repudiation (cannot deny authorship)
   * - Follows PAdES standards for legal validity
   *
   * @param pdfBuffer - PDF buffer to sign
   * @returns Digitally signed PDF buffer
   */
  public async signPdf(pdfBuffer: Buffer): Promise<Buffer> {
    this.logger.log('Starting digital signature process');

    // Get certificate configuration from environment
    const certificatePath = this.configService.get<string>(
      'PDF_SIGNATURE_CERTIFICATE_PATH',
    );
    const certificatePassword = this.configService.get<string>(
      'PDF_SIGNATURE_CERTIFICATE_PASSWORD',
    );

    if (!certificatePath || !certificatePassword) {
      this.logger.warn(
        'PDF digital signature certificate not configured. Skipping digital signature.',
      );
      throw new Error('PDF digital signature certificate not configured');
    }

    // Load the P12/PFX certificate
    this.logger.log(`Loading certificate from: ${certificatePath}`);
    const certificateBuffer = fs.readFileSync(certificatePath);

    // Create P12 signer with certificate and password
    const signer = new P12Signer(certificateBuffer, {
      passphrase: certificatePassword,
    });

    const pdfDoc = await PDFDocument.load(pdfBuffer);
    // Add placeholder for signature to the PDF
    this.logger.log('Adding signature placeholder to PDF...');
    pdflibAddPlaceholder({
      pdfDoc,
      reason: 'Documento assinado digitalmente pela plataforma',
      location: 'Brasil',
      contactInfo: this.configService.get<string>('PLATFORM_CONTACT_EMAIL'),
      name: this.configService.get<string>('PLATFORM_NAME', 'Doc Era'),
      pdfPage: pdfDoc.getPage(1)!,
      widgetRect: [100, 100, 200, 200],
      appName: 'Doc Era',
    });

    const finalPdf = await pdfDoc.save();

    // Sign the PDF with the certificate
    this.logger.log('Applying cryptographic signature...');
    const signedPdf = await SignPdf.sign(finalPdf, signer);

    this.logger.log('✅ PDF digitally signed successfully');
    return Buffer.from(signedPdf);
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
