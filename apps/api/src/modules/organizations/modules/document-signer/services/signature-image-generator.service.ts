import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { SignatureImageType } from '../../../../../database/models/signature-image.model';
import { createCanvas } from 'canvas';

@Injectable()
export class SignatureImageGeneratorService {
  private readonly logger = new Logger(SignatureImageGeneratorService.name);

  /**
   * Generate PNG image buffer from different sources
   */
  async generateSignatureImage(
    type: SignatureImageType,
    data: {
      textData?: { name: string; font: string };
      imageFile?: Express.Multer.File;
      drawData?: string; // base64 PNG string
    },
  ): Promise<Buffer> {
    switch (type) {
      case SignatureImageType.TEXT:
        if (!data.textData) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.signatureImage.textDataRequired',
          );
        }
        return this.generateFromText(data.textData.name, data.textData.font);

      case SignatureImageType.UPLOAD:
        if (!data.imageFile) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.signatureImage.imageFileRequired',
          );
        }
        return this.processUploadedImage(data.imageFile);

      case SignatureImageType.DRAW:
        if (!data.drawData) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.signing.signatureImage.drawDataRequired',
          );
        }
        return this.processDrawData(data.drawData);

      default:
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.signatureImage.invalidType',
          { type },
        );
    }
  }

  /**
   * Generate PNG from text and font name
   */
  private async generateFromText(
    name: string,
    fontName: string,
  ): Promise<Buffer> {
    try {
      // Dynamic import of canvas to avoid issues if not installed
      // Note: canvas package needs to be installed: npm install canvas
      const width = 400;
      const height = 150;
      const canvas = createCanvas(width, height);
      const ctx = canvas.getContext('2d');

      // Set background to transparent
      ctx.clearRect(0, 0, width, height);

      // Map font names to system fonts available in Alpine/Docker
      // Liberation fonts are installed and provide Arial/Times equivalents
      const fontMap: Record<string, string> = {
        Arial: 'Liberation Sans',
        Helvetica: 'Liberation Sans',
        'Times New Roman': 'Liberation Serif',
        Times: 'Liberation Serif',
        'Courier New': 'Liberation Mono',
        Courier: 'Liberation Mono',
        Verdana: 'DejaVu Sans',
        Georgia: 'DejaVu Serif',
        Palatino: 'DejaVu Serif',
        Garamond: 'DejaVu Serif',
        Bookman: 'DejaVu Serif',
        'Comic Sans MS': 'Comic Sans MS', // May fallback to DejaVu Sans
        'Trebuchet MS': 'DejaVu Sans',
        'Arial Black': 'Liberation Sans',
        Impact: 'DejaVu Sans',
      };

      // Get mapped font or use original, with fallback
      const mappedFont = fontMap[fontName] || fontName;
      const fontSize = 48;

      // Try to set font with fallback
      try {
        ctx.font = `${fontSize}px "${mappedFont}", "DejaVu Sans", sans-serif`;
      } catch {
        // If font setting fails, use default
        this.logger.warn(
          `Font "${mappedFont}" not available, using fallback. Original: "${fontName}"`,
        );
        ctx.font = `${fontSize}px "DejaVu Sans", sans-serif`;
      }

      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Draw text centered
      ctx.fillText(name, width / 2, height / 2);

      // Convert to PNG buffer
      return canvas.toBuffer('image/png');
    } catch (error: any) {
      this.logger.error(`Error generating text signature: ${error.message}`);
      if (error.code === 'MODULE_NOT_FOUND') {
        this.logger.error(
          'The canvas library is not installed. Run: npm install canvas',
        );
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.signatureImage.canvasMissing',
        );
      }
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signatureImage.generateTextFailed',
        { reason: error.message },
      );
    }
  }

  /**
   * Process uploaded PNG image
   */
  private async processUploadedImage(
    file: Express.Multer.File,
  ): Promise<Buffer> {
    // Validate file type
    if (file.mimetype !== 'image/png') {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signatureImage.onlyPng',
      );
    }

    // Validate file size (max 2MB)
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (file.size > maxSize) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signatureImage.tooLarge',
      );
    }

    // Return buffer as-is (already PNG)
    return file.buffer;
  }

  /**
   * Process draw data (base64 PNG string)
   */
  private async processDrawData(base64Data: string): Promise<Buffer> {
    try {
      // Remove data URL prefix if present
      const base64String = base64Data.includes(',')
        ? base64Data.split(',')[1]
        : base64Data;

      // Convert base64 to buffer
      const buffer = Buffer.from(base64String, 'base64');

      // Validate it's a PNG by checking magic bytes
      const pngSignature = Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]);
      if (!buffer.slice(0, 8).equals(pngSignature)) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.signatureImage.notPng',
        );
      }

      return buffer;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(`Error processing draw data: ${error.message}`);
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signatureImage.processDrawFailed',
        { reason: error.message },
      );
    }
  }

  /**
   * Get available fonts for text signatures
   */
  getAvailableFonts(): string[] {
    return [
      'Arial',
      'Helvetica',
      'Times New Roman',
      'Courier New',
      'Verdana',
      'Georgia',
      'Palatino',
      'Garamond',
      'Bookman',
      'Comic Sans MS',
      'Trebuchet MS',
      'Arial Black',
      'Impact',
    ];
  }
}
