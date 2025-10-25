import StorageFile, {
  StorageFileAttributes,
} from '../../src/database/models/storage-file.model';
import { randomUUID } from 'node:crypto';

export const buildStorageFile = ({
  data,
}: {
  data?: Partial<StorageFileAttributes>;
}) => {
  return StorageFile.build({
    id: data?.id || randomUUID(),
    key: data?.key || `test-files/${randomUUID()}.pdf`,
    originalFilename: data?.originalFilename || 'test-document.pdf',
    mimeType: data?.mimeType || 'application/pdf',
    size: data?.size || 1024,
    folder: data?.folder || 'documents',
    organizationId: data?.organizationId,
    uploadedBy: data?.uploadedBy,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createStorageFile = async ({
  data,
}: {
  data?: Partial<StorageFileAttributes>;
}): Promise<StorageFile> => {
  return await buildStorageFile({ data }).save();
};
