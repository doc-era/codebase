import { Injectable, Logger } from '@nestjs/common';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import {
  ISignatureProvider,
  SignatureInfo,
} from './signature-provider.interface';

export interface SignatureRenderOptions {
  signatures: SignatureInfo[];
  provider: ISignatureProvider;
  documentHash: string;
}

/**
 * Service for rendering signatures on PDF documents
 */
@Injectable()
export class PdfSignatureRendererService {
  private readonly logger = new Logger(PdfSignatureRendererService.name);

  /**
   * Add visual signatures to PDF document
   * @param pdfBuffer - Original PDF buffer
   * @param options - Signature render options
   * @returns Modified PDF buffer with signatures
   */
  public async addSignaturesToPdf(
    pdfBuffer: Buffer,
    options: SignatureRenderOptions,
  ): Promise<Buffer> {
    try {
      // Load the PDF document
      const pdfDoc = await PDFDocument.load(pdfBuffer);
      const pages = pdfDoc.getPages();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      const fontSize = 8;
      const lineHeight = 10;
      const margin = 10;
      const color = rgb(0.3, 0.3, 0.3);

      // Calculate total height needed for all signatures
      const linesPerSignature =
        options.signatures.reduce((max, sig) => {
          const lines = options.provider.renderSignatureInfo(sig);
          return Math.max(max, lines.length);
        }, 0) + 1; // +1 for spacing

      const totalHeight =
        linesPerSignature * lineHeight * options.signatures.length + 20;

      // Add hash at the bottom of each page
      const hashText = `Hash do documento (SHA-256): ${options.documentHash}`;

      // Add signatures to each page
      for (const page of pages) {
        const { height, width } = page.getSize();
        let currentY = margin + 5;

        // Draw separator line
        page.drawLine({
          start: { x: margin, y: totalHeight + margin },
          end: { x: width - margin, y: totalHeight + margin },
          thickness: 0.5,
          color: rgb(0.7, 0.7, 0.7),
        });

        // Draw hash
        page.drawText(hashText, {
          x: margin,
          y: currentY,
          size: fontSize - 1,
          font: font,
          color: color,
          maxWidth: width - 2 * margin,
        });

        currentY += lineHeight + 5;

        // Draw each signature
        for (let i = 0; i < options.signatures.length; i++) {
          const signature = options.signatures[i];
          const signatureLines =
            options.provider.renderSignatureInfo(signature);

          // Draw signature header
          page.drawText(
            `Assinatura ${i + 1} de ${options.signatures.length}:`,
            {
              x: margin,
              y: currentY,
              size: fontSize,
              font: fontBold,
              color: color,
            },
          );

          currentY += lineHeight;

          // Draw signature details
          for (const line of signatureLines) {
            page.drawText(line, {
              x: margin + 10,
              y: currentY,
              size: fontSize,
              font: font,
              color: color,
              maxWidth: width - 2 * margin - 10,
            });

            currentY += lineHeight;
          }

          // Add spacing between signatures
          currentY += 3;
        }
      }

      // Save and return the modified PDF
      const modifiedPdfBytes = await pdfDoc.save();
      return Buffer.from(modifiedPdfBytes);
    } catch (error) {
      this.logger.error('Error adding signatures to PDF', error);
      throw error;
    }
  }
}
