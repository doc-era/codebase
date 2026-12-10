import { Logger } from '@nestjs/common';
import { Op, WhereOptions } from 'sequelize';
import CustomerDocument from '../../../database/models/customer-document.model';
import Document from '../../../database/models/document.model';
import DocumentVersion from '../../../database/models/document-version.model';
import SignedDocumentVersion from '../../../database/models/signed-document-version.model';
import StorageFile from '../../../database/models/storage-file.model';

/**
 * What the portal may show of a customer's documents: shared (visible), the
 * document not trashed/purged and the pinned version still alive. Always
 * scoped by the session's organization and customer.
 */
export function portalSharedDocumentsQuery(
  organizationId: string,
  customerId: string,
  extra: { documentId?: string; documentIds?: string[]; search?: string } = {},
) {
  const documentWhere: WhereOptions = {
    organizationId,
    deletedAt: null,
    purgedAt: null,
  };
  if (extra.search) {
    const escaped = extra.search.replace(/[\\%_]/g, (c) => `\\${c}`);
    Object.assign(documentWhere, { name: { [Op.iLike]: `%${escaped}%` } });
  }
  const where: WhereOptions = {
    customerId,
    visibleInPortal: true,
    portalVersionId: { [Op.ne]: null },
  };
  if (extra.documentId) Object.assign(where, { documentId: extra.documentId });
  if (extra.documentIds)
    Object.assign(where, { documentId: { [Op.in]: extra.documentIds } });
  return {
    where,
    include: [
      {
        model: Document,
        as: 'document',
        required: true,
        attributes: ['id', 'name', 'folderId'],
        where: documentWhere,
      },
      {
        model: DocumentVersion,
        as: 'portalVersion',
        required: true,
        attributes: ['id', 'storageFileId'],
        where: { deletedAt: null, purgedAt: null },
        include: [
          {
            model: StorageFile,
            as: 'storageFile',
            required: true,
            attributes: ['id', 'mimeType', 'size'],
          },
        ],
      },
      {
        // Set once the client signed: the portal then serves this file
        model: SignedDocumentVersion,
        as: 'portalSignedVersion',
        required: false,
        attributes: ['id', 'storageFileId'],
        include: [
          {
            model: StorageFile,
            as: 'storageFile',
            required: true,
            attributes: ['id', 'mimeType', 'size'],
          },
        ],
      },
    ],
  };
}

export type PortalSharedLink = CustomerDocument & {
  document: Document;
  portalVersion: DocumentVersion & { storageFile: StorageFile };
  portalSignedVersion:
    | (SignedDocumentVersion & { storageFile: StorageFile })
    | null;
};

const logger = new Logger('PortalSharedDocuments');

/** The file the client sees: the signed copy when there is one. */
export function portalFileOf(link: PortalSharedLink): {
  storageFileId: string;
  mimeType: string;
  size: number;
  signed: boolean;
} {
  const signedFile = link.portalSignedVersion?.storageFile;
  if (link.portalSignedVersionId && !signedFile) {
    logger.warn(
      `Signed version ${link.portalSignedVersionId} has no storage file; serving the pinned version`,
    );
  }
  const file = signedFile ?? link.portalVersion.storageFile;
  return {
    storageFileId: file.id,
    mimeType: file.mimeType,
    size: Number(file.size),
    signed: !!signedFile,
  };
}
