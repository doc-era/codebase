import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { createWorker } from 'tesseract.js';
import * as fs from 'fs';
import 'pdf-parse/worker';
import { PDFParse } from 'pdf-parse';
import * as mammoth from 'mammoth';
import { IOcrService, OcrResult } from './ocr-service.interface';

@Injectable()
export class TesseractOcrService implements IOcrService {
  private readonly logger = new Logger(TesseractOcrService.name);

  async processDocument(
    filePath: string,
    mimeType: string,
  ): Promise<OcrResult> {
    this.logger.log(`Processing document: ${filePath}, type: ${mimeType}`);

    try {
      if (mimeType === 'application/pdf') {
        return await this.processPdf(filePath);
      } else if (mimeType.startsWith('image/')) {
        return await this.processImage(filePath);
      } else if (
        mimeType ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        return await this.processDocx(filePath);
      } else if (mimeType === 'text/plain') {
        return await this.processTextFile(filePath);
      }

      throw new BadRequestException(
        `Tipo de arquivo não suportado para OCR: ${mimeType}`,
      );
    } catch (error) {
      this.logger.error(
        `Error processing document: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  async processImage(imagePath: string): Promise<OcrResult> {
    const startTime = Date.now();
    this.logger.log(`Processing image: ${imagePath}`);

    const worker = await createWorker('por', 1, {
      logger: (m) => this.logger.debug(JSON.stringify(m)),
    });

    try {
      const {
        data: { text, confidence },
      } = await worker.recognize(imagePath);

      await worker.terminate();

      const processingTimeMs = Date.now() - startTime;
      this.logger.log(
        `Image processed successfully in ${processingTimeMs}ms, confidence: ${confidence}`,
      );

      return {
        text: text.trim(),
        confidence,
        pageCount: 1,
        language: 'pt-BR',
        processingTimeMs,
      };
    } catch (error) {
      await worker.terminate();
      throw error;
    }
  }

  async processPdf(pdfPath: string): Promise<OcrResult> {
    const startTime = Date.now();
    this.logger.log(`Processing PDF: ${pdfPath}`);

    try {
      // First, try to extract text directly from PDF
      const dataBuffer = fs.readFileSync(pdfPath);
      const pdfData = new PDFParse({
        data: dataBuffer,
      });

      const text = await pdfData.getText();

      // If PDF has extractable text, return it
      if (text.text && text.text.trim().length > 100) {
        this.logger.log(`PDF has extractable text (${text.text.length} chars)`);
        const processingTimeMs = Date.now() - startTime;

        return {
          text: text.text.trim(),
          confidence: 100, // Direct text extraction has 100% confidence
          pageCount: text.pages.length,
          language: 'pt-BR',
          processingTimeMs,
        };
      }

      // If not enough text, PDF is likely scanned - use OCR
      this.logger.log('PDF appears to be scanned, using OCR');
      return await this.processPdfWithOcr(pdfPath, text.pages?.length ?? 0);
    } catch (error) {
      this.logger.error(`Error processing PDF: ${error.message}`);
      throw error;
    }
  }

  private async processPdfWithOcr(
    pdfPath: string,
    pageCount: number,
  ): Promise<OcrResult> {
    const startTime = Date.now();
    this.logger.log(`Processing PDF with OCR (${pageCount} pages)`);

    // Note: For full OCR of PDF pages, you would need pdf-to-image conversion
    // This is a simplified implementation that processes the first page
    // For production, consider using pdf-poppler or similar to convert PDF to images

    // For now, we'll return a placeholder indicating OCR is needed
    // In a full implementation, you would:
    // 1. Convert each PDF page to an image
    // 2. Run OCR on each image
    // 3. Concatenate results

    const processingTimeMs = Date.now() - startTime;

    return {
      text: '[OCR de PDF escaneado requer conversão de PDF para imagens - implementação completa pendente]',
      confidence: 0,
      pageCount,
      language: 'pt-BR',
      processingTimeMs,
    };
  }

  async processDocx(docxPath: string): Promise<OcrResult> {
    const startTime = Date.now();
    this.logger.log(`Processing DOCX: ${docxPath}`);

    try {
      const result = await mammoth.extractRawText({ path: docxPath });
      const processingTimeMs = Date.now() - startTime;

      this.logger.log(
        `DOCX processed successfully in ${processingTimeMs}ms (${result.value.length} chars)`,
      );

      return {
        text: result.value.trim(),
        confidence: 100, // Direct text extraction
        pageCount: 1, // DOCX doesn't have a clear page count concept
        language: 'pt-BR',
        processingTimeMs,
      };
    } catch (error) {
      this.logger.error(`Error processing DOCX: ${error.message}`);
      throw error;
    }
  }

  private async processTextFile(textPath: string): Promise<OcrResult> {
    const startTime = Date.now();
    this.logger.log(`Processing text file: ${textPath}`);

    try {
      const text = fs.readFileSync(textPath, 'utf-8');
      const processingTimeMs = Date.now() - startTime;

      this.logger.log(
        `Text file processed successfully in ${processingTimeMs}ms (${text.length} chars)`,
      );

      return {
        text: text.trim(),
        confidence: 100,
        pageCount: 1,
        language: 'pt-BR',
        processingTimeMs,
      };
    } catch (error) {
      this.logger.error(`Error processing text file: ${error.message}`);
      throw error;
    }
  }
}
