import DocumentDate, {
  DocumentDateAttributes,
} from '../../src/database/models/document-date.model';

export const buildDocumentDate = ({
  data,
}: {
  data?: Partial<DocumentDateAttributes>;
}) => {
  return DocumentDate.build({
    id: data?.id,
    documentId: data?.documentId,
    label: data?.label || 'Important Date',
    date: data?.date || new Date('2024-12-31'),
    resolved: data?.resolved || false,
    resolvedAt: data?.resolvedAt || null,
    resolvedByUserId: data?.resolvedByUserId || null,
    resolutionNotes: data?.resolutionNotes || null,
    createdByUserId: data?.createdByUserId,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createDocumentDate = async ({
  data,
}: {
  data?: Partial<DocumentDateAttributes>;
}): Promise<DocumentDate> => {
  return await buildDocumentDate({ data }).save();
};
