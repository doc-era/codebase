import DocumentFolderDepartment, {
  DocumentFolderDepartmentAttributes,
} from '../../src/database/models/document-folder-department.model';

export const createDocumentFolderDepartment = async ({
  data,
}: {
  data?: Partial<DocumentFolderDepartmentAttributes>;
}): Promise<DocumentFolderDepartment> => {
  return await DocumentFolderDepartment.create({
    documentFolderId: data?.documentFolderId,
    departmentId: data?.departmentId,
    createdAt: data?.createdAt || new Date(),
  });
};

