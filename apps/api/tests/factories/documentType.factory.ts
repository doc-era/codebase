import { DocumentType } from '../../src/database/models/document-type.model';
import type { DocumentTypeAttributes } from '../../src/database/models/document-type.model';

export const buildDocumentType = ({
  data,
}: {
  data?: Partial<DocumentTypeAttributes>;
}) => {
  return DocumentType.build({
    id: data?.id,
    organizationId: data?.organizationId!,
    name: data?.name || 'Test Document Type',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createDocumentType = async ({
  data,
}: {
  data?: Partial<DocumentTypeAttributes>;
}): Promise<DocumentType> => {
  return await buildDocumentType({ data }).save();
};
