import {
  Injectable,
  Logger,
  HttpStatus,
  OnModuleDestroy,
} from '@nestjs/common';
import { createScheduler, createWorker, Scheduler } from 'tesseract.js';
import { promises as fs } from 'fs';
import 'pdf-parse/worker';
import { PDFParse } from 'pdf-parse';
import * as mammoth from 'mammoth';
import { checkPdfProtection } from '../../../../../shared/utils/pdf-protection';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { IOcrService, OcrResult } from './ocr-service.interface';

@Injectable()
export class TesseractOcrService implements IOcrService, OnModuleDestroy {
  private readonly logger = new Logger(TesseractOcrService.name);

  /**
   * One Tesseract worker (loading the language data is the slow part) for the
   * service's lifetime, started on first use. The scheduler queues concurrent
   * images on it.
   */
  private scheduler: Promise<Scheduler> | null = null;

  private getScheduler(): Promise<Scheduler> {
    if (!this.scheduler) {
      this.scheduler = (async () => {
        // 'por': documents are Portuguese whatever the UI language
        const worker = await createWorker('por', 1, {
          logger: (m) => this.logger.debug(JSON.stringify(m)),
        });
        const scheduler = createScheduler();
        scheduler.addWorker(worker);
        return scheduler;
      })();
      // A failed start is retried on the next image
      this.scheduler.catch(() => (this.scheduler = null));
    }
    return this.scheduler;
  }

  async onModuleDestroy() {
    const scheduler = this.scheduler;
    this.scheduler = null;
    if (scheduler) {
      await scheduler.then((s) => s.terminate()).catch(() => undefined);
    }
  }

  async processDocument(
    filePath: string,
    mimeType: string,
    password?: string,
  ): Promise<OcrResult> {
    this.logger.log(`Processing document: ${filePath}, type: ${mimeType}`);

    try {
      if (mimeType === 'application/pdf') {
        return await this.processPdf(filePath, password);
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

      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.documents.ocrUnsupportedType',
        { mimeType },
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

    const scheduler = await this.getScheduler();
    const {
      data: { text, confidence },
    } = await scheduler.addJob('recognize', imagePath);

    const processingTimeMs = Date.now() - startTime;
    this.logger.debug(
      `Image processed successfully in ${processingTimeMs}ms, confidence: ${confidence}`,
    );

    return {
      text: text.trim(),
      confidence,
      pageCount: 1,
      language: 'pt-BR',
      processingTimeMs,
      ocrPages: 1,
    };
  }

  /**
   * pdf-lib cannot open encrypted PDFs, so a protected file cannot be
   * processed. `password` is kept for a future library that can decrypt.
   */
  private async pdfProtection(
    dataBuffer: Buffer,
    password?: string,
  ): Promise<{ isProtected: boolean; canProcess: boolean }> {
    const { isProtected, loadError } = await checkPdfProtection(dataBuffer);

    if (isProtected) {
      this.logger.warn(`PDF is encrypted: ${loadError?.message}`);
      if (password) {
        this.logger.debug(
          'Password provided but pdf-lib does not support password-protected PDFs. Consider using pdf-parse or qpdf for decryption.',
        );
      }
      return { isProtected: true, canProcess: false };
    }

    if (loadError) {
      // Some other error - try to process anyway
      this.logger.warn(
        `PDF load warning (will try to process): ${loadError.message}`,
      );
    } else {
      this.logger.debug('PDF is not protected');
    }
    return { isProtected: false, canProcess: true };
  }

  async processPdf(pdfPath: string, password?: string): Promise<OcrResult> {
    const startTime = Date.now();
    this.logger.log(`Processing PDF: ${pdfPath}`);

    try {
      // Read once: both the protection check and the text extraction need it
      const dataBuffer = await fs.readFile(pdfPath);

      // Check if PDF is protected before processing
      const protectionCheck = await this.pdfProtection(dataBuffer, password);

      if (protectionCheck.isProtected && !protectionCheck.canProcess) {
        this.logger.warn(
          `PDF is password-protected and no valid password provided: ${pdfPath}`,
        );
        const processingTimeMs = Date.now() - startTime;

        return {
          text: '[Documento protegido por senha. Forneça a senha para processar este PDF.]',
          confidence: 0,
          pageCount: 0,
          language: 'pt-BR',
          processingTimeMs,
          ocrPages: 0,
          isProtected: true,
        };
      }

      // First, try to extract text directly from PDF
      const pdfData = new PDFParse({
        data: dataBuffer,
      });

      // No "-- n of N --" page markers: on a scanned PDF of ~7+ pages they
      // alone passed the "has text" threshold below.
      const text = await pdfData.getText({ pageJoiner: '' });

      // If PDF has extractable text, return it
      if (text.text && text.text.trim().length > 100) {
        this.logger.debug(
          `PDF has extractable text (${text.text.length} chars)`,
        );
        const processingTimeMs = Date.now() - startTime;

        return {
          text: text.text.trim(),
          confidence: 100, // Direct text extraction has 100% confidence
          pageCount: text.pages.length,
          language: 'pt-BR',
          processingTimeMs,
          ocrPages: 0,
          isProtected: protectionCheck.isProtected,
        };
      }

      // If not enough text, PDF is likely scanned - use OCR
      this.logger.debug('PDF appears to be scanned, using OCR');
      return await this.processPdfWithOcr(pdfPath, text.pages?.length ?? 0);
    } catch (error) {
      const errorMessage = error.message?.toLowerCase() || '';

      // Check if error is related to encryption/password protection
      if (
        errorMessage.includes('encrypt') ||
        errorMessage.includes('password') ||
        errorMessage.includes('protected') ||
        errorMessage.includes('decrypt')
      ) {
        this.logger.warn(
          `PDF encryption error during processing: ${error.message}`,
        );
        const processingTimeMs = Date.now() - startTime;

        return {
          text: '[Documento protegido por senha ou corrompido. Não foi possível processar este PDF.]',
          confidence: 0,
          pageCount: 0,
          language: 'pt-BR',
          processingTimeMs,
          ocrPages: 0,
          isProtected: true,
        };
      }

      // Check if error is related to corrupted PDF
      if (
        errorMessage.includes('corrupt') ||
        errorMessage.includes('invalid') ||
        errorMessage.includes('malformed')
      ) {
        this.logger.error(`PDF appears to be corrupted: ${error.message}`);
        const processingTimeMs = Date.now() - startTime;

        return {
          text: '[Documento PDF corrompido ou inválido. Não foi possível processar este arquivo.]',
          confidence: 0,
          pageCount: 0,
          language: 'pt-BR',
          processingTimeMs,
          ocrPages: 0,
          isProtected: false,
        };
      }

      // For other errors, log and rethrow
      this.logger.error(`Error processing PDF: ${error.message}`, error.stack);
      throw error;
    }
  }

  private async processPdfWithOcr(
    pdfPath: string,
    pageCount: number,
  ): Promise<OcrResult> {
    const startTime = Date.now();
    this.logger.debug(`Processing PDF with OCR (${pageCount} pages)`);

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
      ocrPages: 0,
    };
  }

  async processDocx(docxPath: string): Promise<OcrResult> {
    const startTime = Date.now();
    this.logger.log(`Processing DOCX: ${docxPath}`);

    try {
      const result = await mammoth.extractRawText({ path: docxPath });
      const processingTimeMs = Date.now() - startTime;

      this.logger.debug(
        `DOCX processed successfully in ${processingTimeMs}ms (${result.value.length} chars)`,
      );

      return {
        text: result.value.trim(),
        confidence: 100, // Direct text extraction
        pageCount: 1, // DOCX doesn't have a clear page count concept
        language: 'pt-BR',
        processingTimeMs,
        ocrPages: 0,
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
      const text = await fs.readFile(textPath, 'utf-8');
      const processingTimeMs = Date.now() - startTime;

      this.logger.debug(
        `Text file processed successfully in ${processingTimeMs}ms (${text.length} chars)`,
      );

      return {
        text: text.trim(),
        confidence: 100,
        pageCount: 1,
        language: 'pt-BR',
        processingTimeMs,
        ocrPages: 0,
      };
    } catch (error) {
      this.logger.error(`Error processing text file: ${error.message}`);
      throw error;
    }
  }
}
