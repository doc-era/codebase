import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { createOrganization } from '../factories/organization.factory';
import { createUser } from '../factories/user.factory';
import { createOrganizationMember } from '../factories/organizationMember.factory';
import { createOrganizationDepartment } from '../factories/organizationDepartment.factory';
import { appendMemberToDepartment } from '../factories/organizationMemberDepartment.factory';
import { createDocument } from '../factories/document.factory';
import { createDocumentFolder } from '../factories/documentFolder.factory';
import { createDocumentVersion } from '../factories/documentVersion.factory';
import { createStorageFile } from '../factories/storageFile.factory';
import { generateUniqueEmail } from './email';
import {
  generateUniqueDepartmentName,
  generateUniqueOrgName,
} from './organization';
import Document from '../../src/database/models/document.model';
import DocumentFolder from '../../src/database/models/document-folder.model';
import DocumentVersion from '../../src/database/models/document-version.model';
import StorageFile from '../../src/database/models/storage-file.model';

/** A fresh organization with one member (no departments). */
export const createOrgWithUser = async () => {
  const organization = await createOrganization({
    data: { name: generateUniqueOrgName() },
  });
  const user = await createUser({ data: { email: generateUniqueEmail('u') } });
  const member = await createOrganizationMember({
    data: { organizationId: organization.id, userId: user.id },
  });
  return { organization, user, member };
};

/** Another member of `organizationId`, optionally placed in departments. */
export const addMember = async (
  organizationId: string,
  departmentIds: string[] = [],
) => {
  const user = await createUser({ data: { email: generateUniqueEmail('m') } });
  const member = await createOrganizationMember({
    data: { organizationId, userId: user.id },
  });
  for (const departmentId of departmentIds) {
    await appendMemberToDepartment({ memberId: member.id, departmentId });
  }
  return { user, member };
};

export const createDepartment = (organizationId: string, prefix = 'Dept') =>
  createOrganizationDepartment({
    data: { name: generateUniqueDepartmentName(prefix) },
    organizationId,
  });

export const createFolder = (
  organizationId: string,
  userId: string,
  data: Partial<{
    name: string;
    parentFolderId: string | null;
    deletedAt: Date | null;
  }> = {},
) =>
  createDocumentFolder({
    data: {
      organizationId,
      createdByUserId: userId,
      name: data.name ?? `Folder ${randomUUID()}`,
      parentFolderId: data.parentFolderId ?? null,
      deletedAt: data.deletedAt ?? null,
    },
  });

/**
 * A document with `versions` versions, each backed by its own storage file
 * (unique S3 key). `deletedAt` trashes the document and all its versions.
 */
export const createDocumentWithFiles = async (
  organizationId: string,
  userId: string,
  {
    deletedAt = null,
    folderId = null,
    versions = 1,
    name,
    size = 1024,
    originalFilename = 'contrato.pdf',
  }: {
    deletedAt?: Date | null;
    folderId?: string | null;
    versions?: number;
    name?: string;
    size?: number;
    originalFilename?: string;
  } = {},
) => {
  const document = await createDocument({
    data: {
      organizationId,
      createdByUserId: userId,
      deletedAt,
      folderId,
      name: name ?? `Doc ${randomUUID()}`,
    },
  });
  const files: StorageFile[] = [];
  const versionRows: DocumentVersion[] = [];
  for (let n = 1; n <= versions; n++) {
    const file = await createStorageFile({
      data: {
        organizationId,
        uploadedBy: userId,
        key: `documents/${organizationId}/${randomUUID()}.pdf`,
        size,
        originalFilename,
      },
    });
    files.push(file);
    versionRows.push(
      await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: file.id,
          uploadedByUserId: userId,
          versionNumber: n,
          deletedAt,
        },
      }),
    );
  }
  return { document, versions: versionRows, files };
};

/** Row lookups that ignore the soft-delete default scopes. */
export const rows = {
  document: (id: string) => Document.unscoped().findByPk(id),
  folder: (id: string) => DocumentFolder.unscoped().findByPk(id),
  version: (id: string) => DocumentVersion.unscoped().findByPk(id),
  file: (id: string) => StorageFile.unscoped().findByPk(id),
};

/** A stand-in for the S3 client that records the keys DeleteObject was sent for. */
export const createS3Spy = () => {
  const s3 = { send: jest.fn() };
  const deletedKeys = () =>
    s3.send.mock.calls
      .map(([command]) => command)
      .filter((command) => command instanceof DeleteObjectCommand)
      .map((command: DeleteObjectCommand) => command.input.Key as string);
  return { s3, deletedKeys };
};
