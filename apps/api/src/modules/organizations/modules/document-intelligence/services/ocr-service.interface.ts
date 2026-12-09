export interface OcrResult {
  text: string;
  confidence: number;
  pageCount: number;
  language: string;
  processingTimeMs: number;
  isProtected?: boolean; // Indicates if PDF was password-protected
  /**
   * Whether `text` is the document's text. False for the placeholders of
   * scanned (OCR not implemented), protected and corrupted PDFs: nothing was
   * processed, so nothing is billed.
   */
  extracted: boolean;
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
