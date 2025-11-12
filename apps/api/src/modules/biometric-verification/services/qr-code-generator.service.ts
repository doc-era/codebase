import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as QRCode from 'qrcode';

@Injectable()
export class QRCodeGeneratorService {
  private readonly logger = new Logger(QRCodeGeneratorService.name);
  private readonly frontendUrl: string;

  constructor(private readonly configService: ConfigService) {
    // Get frontend URL from config, fallback to localhost for development
    this.frontendUrl =
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    this.logger.log(
      `QRCodeGeneratorService initialized with frontend URL: ${this.frontendUrl}`,
    );
  }

  /**
   * Generate a QR code data URL for a biometric verification token
   * @param token - The verification token
   * @returns Data URL of the QR code image
   */
  async generateQRCode(token: string): Promise<string> {
    try {
      const verificationUrl = `${this.frontendUrl}/biometric-verification/${token}`;

      this.logger.debug(`Generating QR code for URL: ${verificationUrl}`);

      // Generate QR code as data URL
      const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 300,
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      });

      this.logger.debug('QR code generated successfully');

      return qrCodeDataUrl;
    } catch (error) {
      this.logger.error('Error generating QR code', error);
      throw new Error(
        `Failed to generate QR code: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  /**
   * Generate verification URL without QR code
   * @param token - The verification token
   * @returns Full URL for verification
   */
  getVerificationUrl(token: string): string {
    return `${this.frontendUrl}/biometric-verification/${token}`;
  }
}
