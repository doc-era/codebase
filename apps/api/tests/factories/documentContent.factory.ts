import DocumentContent, {
  DocumentContentAttributes,
} from '../../src/database/models/document-content.model';
import { OcrStatus } from '../../src/shared/enums/ocr-status.enum';

export const buildDocumentContent = ({
  data,
}: {
  data?: Partial<DocumentContentAttributes>;
}) => {
  return DocumentContent.build({
    id: data?.id,
    documentVersionId: data?.documentVersionId!,
    extractedText: data?.extractedText || null,
    ocrStatus: data?.ocrStatus || OcrStatus.PENDING,
    ocrConfidence: data?.ocrConfidence || null,
    pageCount: data?.pageCount || null,
    language: data?.language || 'pt-BR',
    errorMessage: data?.errorMessage || null,
    processedAt: data?.processedAt || null,
    processingTimeMs: data?.processingTimeMs || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createDocumentContent = async ({
  data,
}: {
  data?: Partial<DocumentContentAttributes>;
}): Promise<DocumentContent> => {
  return await buildDocumentContent({ data }).save();
};
