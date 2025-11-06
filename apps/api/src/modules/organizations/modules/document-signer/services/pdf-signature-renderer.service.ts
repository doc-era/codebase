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
   * Breaks text into multiple lines that fit within maxWidth
   */
  private breakTextIntoLines(
    text: string,
    maxWidth: number,
    fontSize: number,
    font: any,
  ): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      const lineWidth = font.widthOfTextAtSize(testLine, fontSize);

      if (lineWidth > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;

        // If a single word is too long, break it by characters
        const wordWidth = font.widthOfTextAtSize(word, fontSize);
        if (wordWidth > maxWidth) {
          const brokenWord = this.breakLongWord(word, maxWidth, fontSize, font);
          lines.push(...brokenWord.slice(0, -1));
          currentLine = brokenWord[brokenWord.length - 1];
        }
      } else if (lineWidth > maxWidth && !currentLine) {
        // First word is too long, break it by characters
        const brokenWord = this.breakLongWord(word, maxWidth, fontSize, font);
        lines.push(...brokenWord.slice(0, -1));
        currentLine = brokenWord[brokenWord.length - 1];
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }

    return lines;
  }

  /**
   * Breaks a long word (like a hash) into multiple lines by characters
   */
  private breakLongWord(
    word: string,
    maxWidth: number,
    fontSize: number,
    font: any,
  ): string[] {
    const lines: string[] = [];
    let currentLine = '';

    for (const char of word) {
      const testLine = currentLine + char;
      const lineWidth = font.widthOfTextAtSize(testLine, fontSize);

      if (lineWidth > maxWidth && currentLine) {
        lines.push(currentLine);
        currentLine = char;
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }

    return lines;
  }

  /**
   * Calculates optimal font size to fit content in box
   */
  private calculateOptimalFontSize(
    lines: string[],
    maxWidth: number,
    maxHeight: number,
    font: any,
    minFontSize: number = 6,
    maxFontSize: number = 10,
  ): { fontSize: number; lineHeight: number } {
    let fontSize = maxFontSize;
    const padding = 10; // Top and bottom padding

    while (fontSize >= minFontSize) {
      const lineHeight = fontSize + 2;
      const totalHeight = lines.length * lineHeight + padding;

      // Check if all lines fit with this font size
      let allLinesFit = true;
      for (const line of lines) {
        const lineWidth = font.widthOfTextAtSize(line, fontSize);
        if (lineWidth > maxWidth) {
          allLinesFit = false;
          break;
        }
      }

      if (allLinesFit && totalHeight <= maxHeight) {
        return { fontSize, lineHeight };
      }

      fontSize -= 0.5;
    }

    return { fontSize: minFontSize, lineHeight: minFontSize + 2 };
  }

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

    const defaultFontSize = 8;
    const defaultLineHeight = 10;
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

      // Prepare text content
      const signatureLines = options.provider.renderSignatureInfo(signature);
      const headerText = `Assinado por: ${signature.name}`;
      const hashLabel = 'Hash:';

      // Calculate available space
      const availableWidth = posWidth - 10; // Padding
      const availableHeight = posHeight - 10; // Padding

      // Build lines for font size calculation
      const contentLines = [headerText, ...signatureLines, hashLabel];

      // Break content lines to fit width for estimation
      const estimateLines: string[] = [];
      for (const line of contentLines) {
        const broken = this.breakTextIntoLines(
          line,
          availableWidth,
          defaultFontSize,
          font,
        );
        estimateLines.push(...broken);
      }

      // Add 2 lines for the hash (32 characters each)
      estimateLines.push('x'.repeat(32)); // First half of hash
      estimateLines.push('x'.repeat(32)); // Second half of hash

      // Calculate optimal font size
      const { fontSize, lineHeight } = this.calculateOptimalFontSize(
        estimateLines,
        availableWidth,
        availableHeight,
        font,
        5, // Min font size
        9, // Max font size
      );

      // Render content
      let currentY = posY + posHeight - 8; // Start from top with padding

      // Draw header in bold (re-break with final fontSize)
      const headerBrokenLines = this.breakTextIntoLines(
        headerText,
        availableWidth,
        fontSize,
        fontBold,
      );

      for (const line of headerBrokenLines) {
        if (currentY < posY + 5) break;

        page.drawText(line, {
          x: posX + 5,
          y: currentY,
          size: fontSize,
          font: fontBold,
          color: color,
        });

        currentY -= lineHeight;
      }

      // Draw signature info lines (re-break with final fontSize)
      for (const line of signatureLines) {
        const broken = this.breakTextIntoLines(
          line,
          availableWidth,
          fontSize,
          font,
        );

        for (const brokenLine of broken) {
          if (currentY < posY + 5) break;

          page.drawText(brokenLine, {
            x: posX + 5,
            y: currentY,
            size: fontSize,
            font: font,
            color: color,
          });

          currentY -= lineHeight;
        }
      }

      // Draw hash label in bold
      if (currentY >= posY + 5) {
        page.drawText(hashLabel, {
          x: posX + 5,
          y: currentY,
          size: fontSize,
          font: fontBold,
          color: color,
        });
        currentY -= lineHeight;
      }

      // Break hash into 2 lines of 32 characters each
      const hashLine1 = options.documentHash.substring(0, 32);
      const hashLine2 = options.documentHash.substring(32, 64);

      // Draw first half of hash
      page.drawText(hashLine1, {
        x: posX + 5,
        y: currentY,
        size: fontSize,
        font: font,
        color: color,
      });
      currentY -= lineHeight;

      // Draw second half of hash
      page.drawText(hashLine2, {
        x: posX + 5,
        y: currentY,
        size: fontSize,
        font: font,
        color: color,
      });
      currentY -= lineHeight;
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
        linesPerSignature *
          defaultLineHeight *
          defaultPositionSignatures.length +
        20;

      // Add hash at the bottom of each page
      const hashText = `Hash do documento (SHA-256): ${options.documentHash}`;

      // Add signatures to each page
      for (const page of pages) {
        const { width } = page.getSize();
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
          size: defaultFontSize - 1,
          font: font,
          color: color,
        });

        currentY += defaultLineHeight + 5;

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
              size: defaultFontSize,
              font: fontBold,
              color: color,
            },
          );

          currentY += defaultLineHeight;

          // Draw signature details
          for (const line of signatureLines) {
            page.drawText(line, {
              x: margin + 10,
              y: currentY,
              size: defaultFontSize,
              font: font,
              color: color,
            });

            currentY += defaultLineHeight;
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
