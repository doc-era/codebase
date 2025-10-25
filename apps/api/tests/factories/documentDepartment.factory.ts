import DocumentDepartment, {
  DocumentDepartmentAttributes,
} from '../../src/database/models/document-department.model';

export const createDocumentDepartment = async ({
  data,
}: {
  data?: Partial<DocumentDepartmentAttributes>;
}): Promise<DocumentDepartment> => {
  return await DocumentDepartment.create({
    documentId: data?.documentId,
    departmentId: data?.departmentId,
    createdAt: data?.createdAt || new Date(),
  });
};

