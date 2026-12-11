import { Injectable, Logger } from '@nestjs/common';
import type { Locale, MessageKey } from '@doc-era/i18n';
import { formatDate } from '@doc-era/i18n/format';
import { PDFDocument, PDFFont, rgb, StandardFonts } from 'pdf-lib';
import { BiometricVerificationStatus } from '../../../../../database/models/biometric-verification.model';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import {
  ISignatureProvider,
  SignatureInfo,
} from './signature-provider.interface';

/** Letters that NFD does not decompose into a base letter + accent. */
const STROKED_LETTERS: Record<string, string> = {
  Ł: 'L',
  ł: 'l',
  Đ: 'D',
  đ: 'd',
  Ħ: 'H',
  ħ: 'h',
  ı: 'i',
};

/** Biometric status values drawn on the validation page. */
const BIOMETRIC_STATUS_KEYS: Record<BiometricVerificationStatus, MessageKey> = {
  [BiometricVerificationStatus.PENDING]: 'pdf.biometric.status.pending',
  [BiometricVerificationStatus.COMPLETED]: 'pdf.biometric.status.completed',
  [BiometricVerificationStatus.EXPIRED]: 'pdf.biometric.status.expired',
  [BiometricVerificationStatus.FAILED]: 'pdf.biometric.status.failed',
};

/**
 * The standard fonts only encode WinAnsi; drawing any other character
 * (tab, newline, emoji, "Ł", "ễ", ...) throws and would abort the whole
 * signed document. Replace such characters: accented letters fall back to
 * their base letter, anything else to "?". Applied to user-provided text and
 * to every translated string.
 */
const createEncodable = (font: PDFFont) => {
  const supported = new Set(font.getCharacterSet());
  return (text: string): string =>
    Array.from(String(text ?? '').replace(/\s/g, ' '))
      .map((char) => {
        if (supported.has(char.codePointAt(0)!)) return char;
        const base =
          STROKED_LETTERS[char] ??
          char.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const baseIsEncodable =
          base.length > 0 &&
          Array.from(base).every((c) => supported.has(c.codePointAt(0)!));
        return baseIsEncodable ? base : '?';
      })
      .join('');
};

export interface SignatureRenderOptions {
  /** Language of the stamp and validation page (the organization's). */
  locale: Locale;
  /** IANA time zone the dates are drawn in (the organization's). */
  timeZone: string;
  signatures: SignatureInfo[];
  provider: ISignatureProvider;
  documentHash: string;
  signatureRequestCreatedAt: Date;
  frontendUrl: string;
}

/**
 * Service for rendering signatures on PDF documents
 */
@Injectable()
export class PdfSignatureRendererService {
  private readonly logger = new Logger(PdfSignatureRendererService.name);

  constructor(private readonly i18n: I18nService) {}

  /**
   * Add visual signatures to PDF document
   * @param pdfBuffer - Original PDF buffer
   * @param renderOptions - Signature render options
   * @returns Modified PDF buffer with signatures
   */
  public async addSignaturesToPdf(
    pdfBuffer: Buffer,
    renderOptions: SignatureRenderOptions,
  ): Promise<Buffer> {
    // Load the PDF document
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pages = pdfDoc.getPages();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const options = this.toEncodableOptions(renderOptions, font);
    const encodable = createEncodable(font);
    const tr = (key: MessageKey, params?: Record<string, unknown>) =>
      encodable(this.i18n.t(options.locale, key, params));

    const defaultFontSize = 8;
    const color = rgb(0.3, 0.3, 0.3);

    // Handle custom positioned signatures
    for (const signature of options.signatures) {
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

      // Draw signature box border (no background color)
      page.drawRectangle({
        x: posX,
        y: posY,
        width: posWidth,
        height: posHeight,
        borderColor: rgb(0.7, 0.7, 0.7),
        borderWidth: 1,
      });

      // Check if signature image is available
      let imageRendered = false;
      if (signature.signatureImageBuffer) {
        try {
          // Embed PNG image
          const signatureImage = await pdfDoc.embedPng(
            signature.signatureImageBuffer,
          );

          // Calculate image dimensions maintaining aspect ratio
          const imageDims = signatureImage.scale(1);
          const padding = 5;
          const maxImageWidth = posWidth - padding * 2;
          const maxImageHeight = posHeight - padding * 2;

          // Calculate scale to fit within box
          const widthScale = maxImageWidth / imageDims.width;
          const heightScale = maxImageHeight / imageDims.height;
          const scale = Math.min(widthScale, heightScale, 1); // Don't scale up

          const imageWidth = imageDims.width * scale;
          const imageHeight = imageDims.height * scale;

          // Center image horizontally, position at top
          const imageX = posX + (posWidth - imageWidth) / 2;
          const imageY = posY + posHeight - imageHeight - padding;

          // Draw signature image
          page.drawImage(signatureImage, {
            x: imageX,
            y: imageY,
            width: imageWidth,
            height: imageHeight,
          });

          // Draw header text below image if there's space
          const displayName = this.formatSignerName(signature);
          const headerText = tr('pdf.stamp.signedBy', { name: displayName });
          const textY = imageY - 15;

          if (textY > posY + 5) {
            const headerBrokenLines = this.breakTextIntoLines(
              headerText,
              posWidth - padding * 2,
              8,
              fontBold,
            );

            let currentTextY = textY;
            for (const line of headerBrokenLines) {
              if (currentTextY < posY + 5) break;

              page.drawText(line, {
                x: posX + padding,
                y: currentTextY,
                size: 8,
                font: fontBold,
                color: color,
              });

              currentTextY -= 10;
            }
          }

          imageRendered = true;
          this.logger.debug(`Rendered signature image for ${signature.name}`);
        } catch (error) {
          this.logger.warn(
            `Failed to render signature image for ${signature.name}: ${error.message}. Falling back to text.`,
          );
          // imageRendered remains false, will render text below
        }
      }

      // If no image or image rendering failed, render text (fallback)
      if (!imageRendered) {
        // Prepare text content
        const signatureLines = options.provider
          .renderSignatureInfo(signature, {
            locale: options.locale,
            timeZone: options.timeZone,
          })
          .map(encodable);
        const displayName = this.formatSignerName(signature);
        const headerText = tr('pdf.stamp.signedBy', { name: displayName });

        // Calculate available space
        const availableWidth = posWidth - 10; // Padding
        const availableHeight = posHeight - 10; // Padding

        // Build lines for font size calculation
        const contentLines = [headerText, ...signatureLines];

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
      }
    }

    // Add validation page with complete signature information
    await this.addValidationPage(pdfDoc, options);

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

  /**
   * Makes user-provided text encodable by the standard fonts (see
   * createEncodable).
   */
  private toEncodableOptions(
    options: SignatureRenderOptions,
    font: PDFFont,
  ): SignatureRenderOptions {
    const encodable = createEncodable(font);

    return {
      ...options,
      documentHash: encodable(options.documentHash),
      frontendUrl: encodable(options.frontendUrl),
      signatures: options.signatures.map((signature) => ({
        ...signature,
        name: encodable(signature.name),
        email: encodable(signature.email),
        additionalInfo: signature.additionalInfo && {
          ...signature.additionalInfo,
          ...(typeof signature.additionalInfo.label === 'string' && {
            label: encodable(signature.additionalInfo.label),
          }),
          ...(typeof signature.additionalInfo.cpf === 'string' && {
            cpf: encodable(signature.additionalInfo.cpf),
          }),
          ...(typeof signature.additionalInfo.portalAccountEmail ===
            'string' && {
            portalAccountEmail: encodable(
              signature.additionalInfo.portalAccountEmail,
            ),
          }),
          ...(isRepresentation(signature.additionalInfo.representation) && {
            representation: {
              representativeName: encodable(
                signature.additionalInfo.representation.representativeName,
              ),
              onBehalfOf: encodable(
                signature.additionalInfo.representation.onBehalfOf,
              ),
            },
          }),
        },
      })),
    };
  }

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
   * Add validation page to PDF document with complete signature information
   * @param pdfDoc - PDF document
   * @param options - Signature render options
   */
  private async addValidationPage(
    pdfDoc: PDFDocument,
    options: SignatureRenderOptions,
  ): Promise<void> {
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const encodable = createEncodable(font);
    const tr = (key: MessageKey, params?: Record<string, unknown>) =>
      encodable(this.i18n.t(options.locale, key, params));
    const fmtDate = (date: Date) =>
      encodable(this.formatDate(date, options.locale, options.timeZone));

    // Add new page at the end
    let page = pdfDoc.addPage();
    const { width, height } = page.getSize();

    // Colors
    const darkGray = rgb(0.3, 0.3, 0.3); // #4D4D4D
    const lightGray = rgb(0.7, 0.7, 0.7); // #B3B3B3

    // Layout constants
    const margin = 50;
    const lineHeight = 14;
    const sectionSpacing = 20;
    let currentY = height - margin;

    // ========== SECTION 1: HEADER ==========
    // Logo/System Name
    page.drawText('Doc Era', {
      x: margin,
      y: currentY,
      size: 24,
      font: fontBold,
      color: darkGray,
    });
    currentY -= 35;

    // Title
    page.drawText(tr('pdf.validation.title'), {
      x: margin,
      y: currentY,
      size: 16,
      font: fontBold,
      color: darkGray,
    });
    currentY -= 25;

    // Validation URL
    const validationUrl = `${options.frontendUrl}/validate`;
    page.drawText(tr('pdf.validation.validateAt', { url: validationUrl }), {
      x: margin,
      y: currentY,
      size: 10,
      font: font,
      color: darkGray,
    });
    currentY -= 30;

    // Separator line
    page.drawLine({
      start: { x: margin, y: currentY },
      end: { x: width - margin, y: currentY },
      thickness: 1,
      color: lightGray,
    });
    currentY -= sectionSpacing;

    // ========== SECTION 2: REQUEST INFORMATION ==========
    page.drawText(tr('pdf.validation.requestInfo'), {
      x: margin,
      y: currentY,
      size: 12,
      font: fontBold,
      color: darkGray,
    });
    currentY -= lineHeight + 5;

    // Format request creation date
    const createdAtFormatted = fmtDate(options.signatureRequestCreatedAt);

    page.drawText(
      tr('pdf.validation.createdAt', { date: createdAtFormatted }),
      {
        x: margin + 10,
        y: currentY,
        size: 10,
        font: font,
        color: darkGray,
      },
    );
    currentY -= lineHeight;

    page.drawText(
      tr('pdf.validation.totalSigners', { count: options.signatures.length }),
      {
        x: margin + 10,
        y: currentY,
        size: 10,
        font: font,
        color: darkGray,
      },
    );
    currentY -= lineHeight + 5;

    // Document Hash
    page.drawText(tr('pdf.validation.documentHash'), {
      x: margin + 10,
      y: currentY,
      size: 10,
      font: fontBold,
      color: darkGray,
    });
    currentY -= lineHeight;

    page.drawText(options.documentHash, {
      x: margin + 10,
      y: currentY,
      size: 9,
      font: font,
      color: darkGray,
    });
    currentY -= lineHeight - 2;

    // Separator line
    page.drawLine({
      start: { x: margin, y: currentY },
      end: { x: width - margin, y: currentY },
      thickness: 1,
      color: lightGray,
    });
    currentY -= sectionSpacing;

    // ========== SECTION 3: SIGNERS LIST ==========
    page.drawText(tr('pdf.validation.signersList'), {
      x: margin,
      y: currentY,
      size: 12,
      font: fontBold,
      color: darkGray,
    });
    currentY -= lineHeight + 10;

    for (let i = 0; i < options.signatures.length; i++) {
      const signature = options.signatures[i];

      // Check if we need a new page
      // Increase threshold if signature image is present to accommodate image
      const hasSignatureImage = !!signature.signatureImageBuffer;
      const minYRequired = hasSignatureImage ? 280 : 200;

      if (currentY < minYRequired) {
        page = pdfDoc.addPage();
        currentY = height - margin;
      }

      // Store initial Y position for box calculation (after potential page change)
      // Add top padding to move all content down inside the box
      const boxTopPadding = 10;
      const boxBottomPadding = 10;
      const boxStartY = currentY + boxTopPadding; // Start content below top padding

      // Signer box will be drawn after all content is rendered
      const boxX = margin;
      const boxWidth = width - 2 * margin;

      // Move currentY down to account for top padding
      currentY -= boxTopPadding;

      // Signer number (positioned inside the box)
      page.drawText(tr('pdf.validation.signerNumber', { number: i + 1 }), {
        x: margin + 10,
        y: currentY,
        size: 11,
        font: fontBold,
        color: darkGray,
      });
      currentY -= lineHeight + 3;

      // Name
      const displayName = this.formatSignerName(signature);
      page.drawText(tr('pdf.validation.name', { name: displayName }), {
        x: margin + 10,
        y: currentY,
        size: 10,
        font: font,
        color: darkGray,
      });
      currentY -= lineHeight;

      // Email
      page.drawText(tr('pdf.validation.email', { email: signature.email }), {
        x: margin + 10,
        y: currentY,
        size: 10,
        font: font,
        color: darkGray,
      });
      currentY -= lineHeight;

      // Client portal: the account that signed (the email above is the one
      // the organization typed for the signer)
      const portalAccountEmail = signature.additionalInfo?.portalAccountEmail;
      if (typeof portalAccountEmail === 'string' && portalAccountEmail) {
        page.drawText(
          tr('pdf.validation.portalAccount', { email: portalAccountEmail }),
          {
            x: margin + 10,
            y: currentY,
            size: 10,
            font: font,
            color: darkGray,
          },
        );
        currentY -= lineHeight;
      }

      // CPF
      const cpf = (signature.additionalInfo?.cpf as string) || null;
      const formattedCPF = cpf ? this.formatCPF(cpf) : null;
      page.drawText(
        tr('pdf.validation.cpf', {
          value: formattedCPF || tr('pdf.common.notProvided'),
        }),
        {
          x: margin + 10,
          y: currentY,
          size: 10,
          font: font,
          color: darkGray,
        },
      );
      currentY -= lineHeight;

      // Company client signed by its representative
      const representation = signature.additionalInfo?.representation;
      if (isRepresentation(representation)) {
        const text = representation.representativeName
          ? tr('pdf.validation.representedBy', {
              representative: representation.representativeName,
              company: representation.onBehalfOf,
            })
          : tr('pdf.validation.representedOnly', {
              company: representation.onBehalfOf,
            });
        for (const line of this.breakTextIntoLines(
          tr('pdf.validation.representation', { text }),
          width - 2 * margin - 20,
          10,
          font,
        )) {
          page.drawText(line, {
            x: margin + 10,
            y: currentY,
            size: 10,
            font: font,
            color: darkGray,
          });
          currentY -= lineHeight;
        }
      }

      // Authentication method
      const authLabel = encodable(
        options.provider.getAuthMethodLabel(
          signature.authenticationMethod as any,
          options.locale,
        ),
      );
      page.drawText(tr('pdf.validation.authMethod', { method: authLabel }), {
        x: margin + 10,
        y: currentY,
        size: 10,
        font: font,
        color: darkGray,
      });
      currentY -= lineHeight;

      // IP Address
      const ipAddress =
        ((signature.additionalInfo?.biometricVerification as any)
          ?.ipAddress as string) || tr('pdf.common.notAvailable');
      page.drawText(tr('pdf.validation.ip', { ip: encodable(ipAddress) }), {
        x: margin + 10,
        y: currentY,
        size: 10,
        font: font,
        color: darkGray,
      });
      currentY -= lineHeight;

      // Signed at
      const signedAtFormatted = fmtDate(signature.signedAt);

      page.drawText(
        tr('pdf.validation.signedAt', { date: signedAtFormatted }),
        {
          x: margin + 10,
          y: currentY,
          size: 10,
          font: font,
          color: darkGray,
        },
      );
      currentY -= lineHeight;

      // Add biometric verification info if available
      const biometricData = signature.additionalInfo
        ?.biometricVerification as any;
      if (biometricData) {
        const biometricStatusKey =
          BIOMETRIC_STATUS_KEYS[
            biometricData.verificationStatus as BiometricVerificationStatus
          ];
        page.drawText(
          tr('pdf.validation.biometricVerification', {
            status: biometricStatusKey
              ? tr(biometricStatusKey)
              : encodable(biometricData.verificationStatus),
          }),
          {
            x: margin + 10,
            y: currentY,
            size: 10,
            font: fontBold,
            color: darkGray,
          },
        );
        currentY -= lineHeight;

        if (biometricData.similarityScore !== null) {
          page.drawText(
            `  ${tr('pdf.validation.similarityScore', { score: Number(biometricData.similarityScore).toFixed(2) })}`,
            {
              x: margin + 10,
              y: currentY,
              size: 9,
              font: font,
              color: darkGray,
            },
          );
          currentY -= lineHeight;
        }

        if (biometricData.confidenceScore !== null) {
          page.drawText(
            `  ${tr('pdf.validation.confidence', { score: Number(biometricData.confidenceScore).toFixed(2) })}`,
            {
              x: margin + 10,
              y: currentY,
              size: 9,
              font: font,
              color: darkGray,
            },
          );
          currentY -= lineHeight;
        }

        const verificationDate = fmtDate(new Date(biometricData.createdAt));
        page.drawText(
          `  ${tr('pdf.validation.verifiedAt', { date: verificationDate })}`,
          {
            x: margin + 10,
            y: currentY,
            size: 9,
            font: font,
            color: darkGray,
          },
        );
        currentY -= lineHeight;
      }

      // Add custom signature image at the end of the section if available
      if (signature.signatureImageBuffer) {
        try {
          // Embed PNG image
          const signatureImage = await pdfDoc.embedPng(
            signature.signatureImageBuffer,
          );

          // Calculate image dimensions maintaining aspect ratio
          const imageDims = signatureImage.scale(1);
          const maxImageWidth = 200; // Max width for signature image in validation page
          const maxImageHeight = 80; // Max height for signature image in validation page

          // Calculate scale to fit within max dimensions
          const widthScale = maxImageWidth / imageDims.width;
          const heightScale = maxImageHeight / imageDims.height;
          const scale = Math.min(widthScale, heightScale, 1); // Don't scale up

          const imageWidth = imageDims.width * scale;
          const imageHeight = imageDims.height * scale;

          // Add spacing before signature image
          currentY -= 10;

          // Position image aligned to the left at the bottom of the signer box
          const imageX = margin + 10; // Align to left with padding
          const imageY = currentY - imageHeight;

          // Draw signature image
          page.drawImage(signatureImage, {
            x: imageX,
            y: imageY,
            width: imageWidth,
            height: imageHeight,
          });

          // Update currentY to account for image height
          currentY = imageY - 5; // 5px spacing below image

          this.logger.debug(
            `Rendered custom signature image for ${signature.name} in validation page`,
          );
        } catch (error) {
          this.logger.warn(
            `Failed to render signature image for ${signature.name} in validation page: ${error.message}`,
          );
        }
      }

      // Calculate actual box height and draw it
      // boxStartY already includes top padding, so we just need to add bottom padding
      const boxHeight = boxStartY - currentY + boxBottomPadding;
      const boxY = currentY - boxBottomPadding; // Position box with bottom padding

      // Draw the box border (no background color, only border)
      page.drawRectangle({
        x: boxX,
        y: boxY,
        width: boxWidth,
        height: boxHeight,
        borderColor: lightGray,
        borderWidth: 0.5,
      });

      currentY -= 10; // Extra spacing between signers
    }

    currentY -= 10;

    // Separator line
    page.drawLine({
      start: { x: margin, y: currentY },
      end: { x: width - margin, y: currentY },
      thickness: 1,
      color: lightGray,
    });
    currentY -= sectionSpacing;

    // ========== SECTION 4: SIGNATURE HISTORY/LOGS ==========
    page.drawText(tr('pdf.validation.history'), {
      x: margin,
      y: currentY,
      size: 12,
      font: fontBold,
      color: darkGray,
    });
    currentY -= lineHeight + 10;

    // Create timeline of events
    interface TimelineEvent {
      date: Date;
      description: string;
    }

    const timeline: TimelineEvent[] = [];

    // Add request creation event
    timeline.push({
      date: options.signatureRequestCreatedAt,
      description: tr('pdf.events.requestCreated'),
    });

    // Add signature events
    for (const signature of options.signatures) {
      const displayName = this.formatSignerName(signature);
      timeline.push({
        date: signature.signedAt,
        description: tr('pdf.events.signed', {
          name: displayName,
          email: signature.email,
        }),
      });
    }

    // Sort timeline chronologically
    timeline.sort((a, b) => a.date.getTime() - b.date.getTime());

    // Render timeline
    for (const event of timeline) {
      // Check if we need a new page
      if (currentY < 100) {
        page = pdfDoc.addPage();
        currentY = height - margin;
      }

      const eventDateFormatted = fmtDate(event.date);

      // Event time
      page.drawText(`• ${eventDateFormatted}`, {
        x: margin + 10,
        y: currentY,
        size: 10,
        font: fontBold,
        color: darkGray,
      });
      currentY -= lineHeight;

      // Event description
      page.drawText(`  ${event.description}`, {
        x: margin + 10,
        y: currentY,
        size: 10,
        font: font,
        color: darkGray,
      });
      currentY -= lineHeight + 5;
    }

    // Footer note
    currentY -= 10;
    page.drawText(tr('pdf.validation.footer'), {
      x: margin,
      y: currentY,
      size: 9,
      font: fontBold,
      color: darkGray,
    });
  }

  private formatDate(date: Date, locale: Locale, timeZone: string): string {
    return formatDate(date, locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone,
    });
  }

  /**
   * Formats CPF string to XXX.XXX.XXX-XX format
   * @param cpf - CPF string (with or without formatting)
   * @returns Formatted CPF string
   */
  private formatCPF(cpf: string): string {
    if (!cpf) return cpf;
    // Remove any non-digit characters
    const cleanCPF = cpf.replace(/\D/g, '');
    // Check if has 11 digits
    if (cleanCPF.length !== 11) return cpf;
    // Format as XXX.XXX.XXX-XX
    return cleanCPF.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }

  /**
   * Formats signer name with label if available
   * @param signature - Signature info
   * @returns Formatted name: "Nome (label)" or "Nome"
   */
  private formatSignerName(signature: SignatureInfo): string {
    const label = (signature.additionalInfo?.label as string) || null;
    if (label) {
      return `${signature.name} (${label})`;
    }
    return signature.name;
  }
}

/** additionalInfo.representation: "<representativeName> em nome de <onBehalfOf>". */
function isRepresentation(
  value: unknown,
): value is { representativeName: string; onBehalfOf: string } {
  const v = value as { representativeName?: unknown; onBehalfOf?: unknown };
  return (
    !!v &&
    typeof v.onBehalfOf === 'string' &&
    !!v.onBehalfOf &&
    typeof v.representativeName === 'string'
  );
}
