import DocumentVersion, {
  DocumentVersionAttributes,
} from '../../src/database/models/document-version.model';
import { randomUUID } from 'node:crypto';

export const buildDocumentVersion = ({
  data,
}: {
  data?: Partial<DocumentVersionAttributes>;
}) => {
  return DocumentVersion.build({
    id: data?.id || randomUUID(),
    documentId: data?.documentId,
    storageFileId: data?.storageFileId,
    versionNumber: data?.versionNumber || 1,
    uploadedByUserId: data?.uploadedByUserId ?? null,
    uploadedByCustomerAccountId: data?.uploadedByCustomerAccountId ?? null,
    uploadNotes: data?.uploadNotes || null,
    createdAt: new Date(),
    deletedAt: data?.deletedAt || null,
    deletedByUserId: data?.deletedByUserId || null,
  });
};

export const createDocumentVersion = async ({
  data,
}: {
  data?: Partial<DocumentVersionAttributes>;
}): Promise<DocumentVersion> => {
  return await buildDocumentVersion({ data }).save();
};
