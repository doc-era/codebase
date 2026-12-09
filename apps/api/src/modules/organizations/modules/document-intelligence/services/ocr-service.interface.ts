export interface OcrResult {
  text: string;
  confidence: number;
  pageCount: number;
  language: string;
  processingTimeMs: number;
  isProtected?: boolean; // Indicates if PDF was password-protected
  /**
   * Pages that went through the OCR engine (Tesseract), i.e. what is billed.
   * 0 when the text was read directly (PDF text layer, DOCX, plain text) and
   * for placeholders (scanned PDF while OCR of PDFs is not implemented,
   * protected or corrupted file).
   */
  ocrPages: number;
}

export interface IOcrService {
  processDocument(
    filePath: string,
    mimeType: string,
    password?: string,
  ): Promise<OcrResult>;
  processImage(imagePath: string): Promise<OcrResult>;
  processPdf(pdfPath: string, password?: string): Promise<OcrResult>;
  processDocx(docxPath: string): Promise<OcrResult>;
}
