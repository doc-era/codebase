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
    // Load the PDF document
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pages = pdfDoc.getPages();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const fontSize = 8;
    const lineHeight = 10;
    const margin = 10;
    const color = rgb(0.3, 0.3, 0.3);

    // Separate signatures by positioning mode
    const customPositionSignatures = options.signatures.filter(
      (sig) => sig.position,
    );
    const defaultPositionSignatures = options.signatures.filter(
      (sig) => !sig.position,
    );

    // Handle custom positioned signatures
    for (const signature of customPositionSignatures) {
      if (!signature.position) continue;

      // Ensure position values are numbers (convert from string if necessary)
      const posPage = Number(signature.position.page);
      const posX = Number(signature.position.x);
      const posY = Number(signature.position.y);
      const posWidth = Number(signature.position.width);
      const posHeight = Number(signature.position.height);

      const pageIndex = posPage - 1; // Convert to 0-indexed
      if (pageIndex < 0 || pageIndex >= pages.length) {
        this.logger.warn(
          `Signature position page ${posPage} is out of bounds. Skipping.`,
        );
        continue;
      }

      const page = pages[pageIndex];
      const { height } = page.getSize();

      // Draw signature box background
      page.drawRectangle({
        x: posX,
        y: posY,
        width: posWidth,
        height: posHeight,
        borderColor: rgb(0.7, 0.7, 0.7),
        borderWidth: 1,
        color: rgb(0.98, 0.98, 0.98),
      });

      // Draw signature content
      const signatureLines = options.provider.renderSignatureInfo(signature);
      let currentY = posY + posHeight - 15;

      // Draw signature header
      page.drawText(`Assinado por: ${signature.name}`, {
        x: posX + 5,
        y: currentY,
        size: fontSize,
        font: fontBold,
        color: color,
        maxWidth: posWidth - 10,
      });

      currentY -= lineHeight;

      // Draw signature details (limit to what fits in the box)
      for (const line of signatureLines) {
        if (currentY < posY + 5) break; // Don't overflow the box

        page.drawText(line, {
          x: posX + 5,
          y: currentY,
          size: fontSize - 1,
          font: font,
          color: color,
          maxWidth: posWidth - 10,
        });

        currentY -= lineHeight;
      }
    }

    // Handle default positioned signatures (footer of all pages)
    if (defaultPositionSignatures.length > 0) {
      // Calculate total height needed for default signatures
      const linesPerSignature =
        defaultPositionSignatures.reduce((max, sig) => {
          const lines = options.provider.renderSignatureInfo(sig);
          return Math.max(max, lines.length);
        }, 0) + 1; // +1 for spacing

      const totalHeight =
        linesPerSignature * lineHeight * defaultPositionSignatures.length + 20;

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
        for (let i = 0; i < defaultPositionSignatures.length; i++) {
          const signature = defaultPositionSignatures[i];
          const signatureLines =
            options.provider.renderSignatureInfo(signature);

          // Draw signature header
          page.drawText(
            `Assinatura ${i + 1} de ${defaultPositionSignatures.length}:`,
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
    }

    // Save and return the modified PDF
    // Use options that ensure compatibility with digital signature libraries
    const modifiedPdfBytes = await pdfDoc.save({
      useObjectStreams: false, // Disable object streams for better compatibility
      addDefaultPage: false,
      objectsPerTick: Infinity,
      updateFieldAppearances: false, // Prevent invalid field appearances
    });
    return Buffer.from(modifiedPdfBytes);
  }
}
