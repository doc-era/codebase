import DocumentFolder, {
  DocumentFolderAttributes,
} from '../../src/database/models/document-folder.model';

export const buildDocumentFolder = ({
  data,
}: {
  data?: Partial<DocumentFolderAttributes>;
}) => {
  return DocumentFolder.build({
    id: data?.id,
    organizationId: data?.organizationId,
    parentFolderId: data?.parentFolderId || null,
    name: data?.name || 'Test Folder',
    description: data?.description || 'Test folder description',
    createdByUserId: data?.createdByUserId ?? null,
    createdByCustomerAccountId: data?.createdByCustomerAccountId ?? null,
    resolvedDepartmentIds: data?.resolvedDepartmentIds || [],
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: data?.deletedAt || null,
    deletedByMemberId: data?.deletedByMemberId || null,
  });
};

export const createDocumentFolder = async ({
  data,
}: {
  data?: Partial<DocumentFolderAttributes>;
}): Promise<DocumentFolder> => {
  return await buildDocumentFolder({ data }).save();
};
