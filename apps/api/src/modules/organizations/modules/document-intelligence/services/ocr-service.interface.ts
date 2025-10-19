export interface OcrResult {
  text: string;
  confidence: number;
  pageCount: number;
  language: string;
  processingTimeMs: number;
}

export interface IOcrService {
  processDocument(filePath: string, mimeType: string): Promise<OcrResult>;
  processImage(imagePath: string): Promise<OcrResult>;
  processPdf(pdfPath: string): Promise<OcrResult>;
  processDocx(docxPath: string): Promise<OcrResult>;
}
