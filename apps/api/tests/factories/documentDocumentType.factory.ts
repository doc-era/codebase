import { DocumentDocumentType } from '../../src/database/models/document-document-type.model';
import type { DocumentDocumentTypeAttributes } from '../../src/database/models/document-document-type.model';

export const buildDocumentDocumentType = ({
  data,
}: {
  data?: Partial<DocumentDocumentTypeAttributes>;
}) => {
  return DocumentDocumentType.build({
    id: data?.id,
    documentId: data?.documentId!,
    documentTypeId: data?.documentTypeId!,
    assignedAt: data?.assignedAt || new Date(),
    assignedByMemberId: data?.assignedByMemberId!,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createDocumentDocumentType = async ({
  data,
}: {
  data?: Partial<DocumentDocumentTypeAttributes>;
}): Promise<DocumentDocumentType> => {
  return await buildDocumentDocumentType({ data }).save();
};
