import Document, {
  DocumentAttributes,
} from '../../src/database/models/document.model';

export const buildDocument = ({
  data,
}: {
  data?: Partial<DocumentAttributes>;
}) => {
  return Document.build({
    id: data?.id,
    organizationId: data?.organizationId,
    folderId: data?.folderId || null,
    name: data?.name || 'Test Document',
    description: data?.description || 'Test document description',
    createdByUserId: data?.createdByUserId ?? null,
    createdByCustomerAccountId: data?.createdByCustomerAccountId ?? null,
    resolvedDepartmentIds: data?.resolvedDepartmentIds || [],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: data?.deletedAt || null,
    deletedByMemberId: data?.deletedByMemberId || null,
  });
};

export const createDocument = async ({
  data,
}: {
  data?: Partial<DocumentAttributes>;
}): Promise<Document> => {
  return await buildDocument({ data }).save();
};
