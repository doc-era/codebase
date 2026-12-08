export interface OcrResult {
  text: string;
  confidence: number;
  pageCount: number;
  language: string;
  processingTimeMs: number;
  isProtected?: boolean; // Indicates if PDF was password-protected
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
