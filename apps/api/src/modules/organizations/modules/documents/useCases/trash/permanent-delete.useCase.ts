import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import SignatureRequest, {
  SignatureRequestStatus,
} from '../../../../../../database/models/signature-request.model';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { AuditService } from '../../../../../audit/audit.service';
import { SystemActor, SystemReason } from '../../../../../audit/audit-text';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';

interface Params {
  itemId: string;
  itemType: 'document' | 'folder' | 'version';
  organizationId: string;
  /** Who purges; omitted for the automatic trash cleanup. */
  userId?: string | null;
}

/** A document or version that left the trash but was kept (sent for signature). */
export interface RetainedItem {
  itemType: 'document' | 'version';
  id: string;
  name: string;
}

export interface PermanentDeleteResponse {
  /** Purged but kept: rows and files stay, hidden from the organization. */
  retained: RetainedItem[];
}

type Response = PermanentDeleteResponse;

/** Pending requests on a purged document can no longer be signed. */
const PURGE_CANCELLATION_REASON = 'Documento apagado de vez da lixeira';
const RETAINED_REASON = SystemReason.RETAINED_FOR_SIGNATURE;

@Injectable()
export class PermanentDeleteUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(PermanentDeleteUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    private readonly deleteFileUseCase: DeleteFileUseCase,
    private readonly auditService: AuditService,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { itemId, itemType, organizationId } = params;
    const ctx: PurgeContext = {
      organizationId,
      userId: params.userId ?? null,
      purgedAt: new Date(),
      retained: [],
      transaction,
    };

    if (itemType === 'document') {
      await this.permanentDeleteDocument(itemId, ctx);
    } else if (itemType === 'folder') {
      await this.permanentDeleteFolder(itemId, ctx);
    } else if (itemType === 'version') {
      await this.permanentDeleteVersion(itemId, ctx);
    }

    return { retained: ctx.retained };
  }

  private async permanentDeleteDocument(
    documentId: string,
    ctx: PurgeContext,
  ): Promise<void> {
    const { organizationId, transaction } = ctx;
    const document = await this.documentModel.scope('onlyDeleted').findOne({
      where: { id: documentId, organizationId },
      include: [
        {
          model: DocumentVersion.unscoped(),
          as: 'versions',
          include: [
            {
              model: StorageFile,
              as: 'storageFile',
            },
          ],
        },
      ],
      transaction,
    });

    if (!document) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.trash.documentNotFound',
      );
    }

    const sentForSignature = await this.documentsSentForSignature(
      [documentId],
      transaction,
    );
    if (sentForSignature.has(documentId)) {
      await this.softPurgeDocument(document, ctx, { detach: false });
      return;
    }

    await this.hardDeleteDocument(document, transaction);
  }

  /** Rows, storage records and (after commit) S3 objects of a document. */
  private async hardDeleteDocument(
    document: Document,
    transaction: Transaction,
  ): Promise<void> {
    this.logger.log(
      `Permanently deleting document ${document.id} with ${document.versions.length} versions`,
    );

    for (const version of document.versions) {
      if (version.storageFile) {
        this.deleteFromStorageAfterCommit(version.storageFile.key, transaction);
      }

      // Delete version first (dates and notifications will be cascade deleted)
      await version.destroy({ transaction });

      // Delete storage file record after version
      if (version.storageFile) {
        await this.storageFileModel.destroy({
          where: { id: version.storageFile.id },
          transaction,
        });
      }
    }

    // Delete document (associations will be cascade deleted)
    await document.destroy({ transaction });
  }

  /**
   * A document that was sent for signature can't be deleted: the signature
   * requests (RESTRICT FK) and the signed files are evidence. It is marked
   * purged instead, with all its versions, and keeps every row and S3
   * object. It no longer shows anywhere in the organization (trash included);
   * an admin can put it back in the trash. Pending requests are cancelled so
   * nobody signs a document the organization deleted.
   *
   * `detach`: the folder it sits in is being deleted, so it moves to no folder.
   */
  private async softPurgeDocument(
    document: Document,
    ctx: PurgeContext,
    { detach }: { detach: boolean },
  ): Promise<void> {
    const { userId, purgedAt, transaction } = ctx;
    const folderId = document.folderId;

    await this.documentModel.unscoped().update(
      {
        purgedAt,
        purgedByUserId: userId,
        ...(detach ? { folderId: null } : {}),
      },
      { where: { id: document.id }, transaction },
    );
    // Every version goes with it (versions purged on their own earlier keep
    // their own purgedAt, so restoring the document leaves them purged).
    await this.versionModel
      .unscoped()
      .update(
        { deletedAt: purgedAt, deletedByUserId: userId },
        { where: { documentId: document.id, deletedAt: null }, transaction },
      );
    await this.versionModel
      .unscoped()
      .update(
        { purgedAt, purgedByUserId: userId },
        { where: { documentId: document.id, purgedAt: null }, transaction },
      );
    const cancelled = await this.cancelOpenSignatureRequests(
      { documentId: document.id },
      ctx,
    );

    this.logger.log(
      `Document ${document.id} was sent for signature: purged from the trash but kept`,
    );
    ctx.retained.push({
      itemType: 'document',
      id: document.id,
      name: document.name,
    });
    await this.recordRetained(ctx, {
      resourceType: AuditResourceType.DOCUMENT,
      id: document.id,
      name: document.name,
      details: {
        retained: true,
        cancelledSignatureRequests: cancelled,
        ...(detach && folderId ? { detachedFromFolderId: folderId } : {}),
      },
    });
  }

  private async permanentDeleteFolder(
    folderId: string,
    ctx: PurgeContext,
  ): Promise<void> {
    const { organizationId, transaction } = ctx;
    // Only a folder in this organization's trash. The hard delete below
    // cascades (parent_folder_id ON DELETE CASCADE) to every subfolder, live
    // or not, so an unchecked id would wipe another org's (or a live) tree.
    // No error: when emptying the trash a subfolder may already be gone
    // with its parent.
    const folder = await this.folderModel.scope('onlyDeleted').findOne({
      where: { id: folderId, organizationId },
      attributes: ['id'],
      transaction,
    });

    if (!folder) {
      this.logger.warn(
        `Folder ${folderId} is not in the trash of organization ${organizationId}; nothing to delete`,
      );
      return;
    }

    // Get all subfolders recursively
    const allFolderIds = await this.getAllSubfolderIds(
      folderId,
      organizationId,
      transaction,
    );

    // Include the main folder in the list
    const allFoldersToDelete = [folderId, ...allFolderIds];

    this.logger.log(
      `Permanently deleting folder ${folderId} with ${allFolderIds.length} subfolders`,
    );

    // Get all documents in all folders
    const documents = await this.documentModel.scope('onlyDeleted').findAll({
      where: {
        organizationId,
        folderId: allFoldersToDelete,
      },
      include: [
        {
          model: DocumentVersion.unscoped(),
          as: 'versions',
          include: [
            {
              model: StorageFile,
              as: 'storageFile',
            },
          ],
        },
      ],
      transaction,
    });

    this.logger.debug(
      `Found ${documents.length} documents to permanently delete`,
    );

    // Documents sent for signature are kept (purged) and moved out of the
    // folders, so the folder rows can still go. The rest is deleted.
    const sentForSignature = await this.documentsSentForSignature(
      documents.map((d) => d.id),
      transaction,
    );
    for (const document of documents) {
      if (sentForSignature.has(document.id)) {
        await this.softPurgeDocument(document, ctx, { detach: true });
      } else {
        await this.hardDeleteDocument(document, transaction);
      }
    }
    // Documents purged earlier on their own may still point at these folders.
    await this.documentModel.unscoped().update(
      { folderId: null },
      {
        where: {
          organizationId,
          folderId: allFoldersToDelete,
          purgedAt: { [Op.ne]: null },
        },
        transaction,
      },
    );

    // Delete all subfolders (in reverse order - deepest first)
    // Associations with departments will be cascade deleted
    for (const subfolderId of allFolderIds.reverse()) {
      await this.folderModel.unscoped().destroy({
        where: { id: subfolderId },
        transaction,
      });
    }

    // Delete main folder
    await this.folderModel.unscoped().destroy({
      where: { id: folderId },
      transaction,
    });

    this.logger.debug(
      `Successfully permanently deleted folder ${folderId}: ${allFolderIds.length} subfolders and ${documents.length} documents`,
    );
  }

  private async permanentDeleteVersion(
    versionId: string,
    ctx: PurgeContext,
  ): Promise<void> {
    const { organizationId, transaction } = ctx;
    const version = await this.versionModel.scope('onlyDeleted').findOne({
      where: { id: versionId },
      include: [
        {
          model: Document.unscoped(),
          as: 'document',
          where: { organizationId },
          required: true,
        },
        {
          model: StorageFile,
          as: 'storageFile',
        },
      ],
      transaction,
    });

    if (!version) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.trash.versionNotFound',
      );
    }

    const requests = await this.signatureRequestModel.count({
      where: { documentVersionId: versionId },
      transaction,
    });
    if (requests > 0) {
      await this.softPurgeVersion(version, ctx);
      return;
    }

    this.logger.debug(`Permanently deleting version ${versionId}`);

    if (version.storageFile) {
      this.deleteFromStorageAfterCommit(version.storageFile.key, transaction);
    }

    // Delete version from database (CASCADE will handle relations)
    await version.destroy({ transaction });

    // Delete storage file record
    if (version.storageFile) {
      await this.storageFileModel.destroy({
        where: { id: version.storageFile.id },
        transaction,
      });
    }

    this.logger.debug(`Successfully permanently deleted version ${versionId}`);
  }

  /** Same as softPurgeDocument, for one old version of a live document. */
  private async softPurgeVersion(
    version: DocumentVersion,
    ctx: PurgeContext,
  ): Promise<void> {
    const { userId, purgedAt, transaction } = ctx;
    await this.versionModel
      .unscoped()
      .update(
        { purgedAt, purgedByUserId: userId },
        { where: { id: version.id }, transaction },
      );
    const cancelled = await this.cancelOpenSignatureRequests(
      { documentVersionId: version.id },
      ctx,
    );

    // The response keeps the readable name; the audit entry stores the
    // document's name plus the number so each reader words it in their language.
    const name = `Versão ${version.versionNumber} de ${version.document.name}`;
    this.logger.log(
      `Version ${version.id} was sent for signature: purged from the trash but kept`,
    );
    ctx.retained.push({ itemType: 'version', id: version.id, name });
    await this.recordRetained(ctx, {
      resourceType: AuditResourceType.DOCUMENT_VERSION,
      id: version.id,
      name: version.document.name,
      details: {
        retained: true,
        versionNumber: version.versionNumber,
        documentId: version.documentId,
        cancelledSignatureRequests: cancelled,
      },
    });
  }

  /** Ids (of the given ones) that have at least one signature request. */
  private async documentsSentForSignature(
    documentIds: string[],
    transaction: Transaction,
  ): Promise<Set<string>> {
    if (!documentIds.length) return new Set();
    const requests = await this.signatureRequestModel.findAll({
      where: { documentId: documentIds },
      attributes: ['documentId'],
      transaction,
    });
    return new Set(requests.map((r) => r.documentId));
  }

  private async cancelOpenSignatureRequests(
    where: { documentId: string } | { documentVersionId: string },
    ctx: PurgeContext,
  ): Promise<number> {
    const [count] = await this.signatureRequestModel.update(
      {
        status: SignatureRequestStatus.CANCELLED,
        cancelledAt: ctx.purgedAt,
        cancelledByUserId: ctx.userId,
        cancellationReason: PURGE_CANCELLATION_REASON,
      },
      {
        where: {
          ...where,
          organizationId: ctx.organizationId,
          status: [
            SignatureRequestStatus.PENDING,
            SignatureRequestStatus.IN_PROGRESS,
          ],
        },
        transaction: ctx.transaction,
      },
    );
    return count;
  }

  /** In the same transaction: no entry if the purge rolls back. */
  private recordRetained(
    ctx: PurgeContext,
    item: {
      resourceType: AuditResourceType;
      id: string;
      name: string;
      details: Record<string, unknown>;
    },
  ) {
    return this.auditService.log(
      {
        organizationId: ctx.organizationId,
        userId: ctx.userId,
        action: AuditAction.PERMANENT_DELETE,
        resourceType: item.resourceType,
        resourceId: item.id,
        resourceName: item.name,
        ...(ctx.userId
          ? {}
          : {
              actor: {
                type: 'system' as const,
                name: SystemActor.TRASH_CLEANUP,
              },
              isSystemAction: true,
            }),
        metadata: { reason: RETAINED_REASON, details: item.details },
      },
      ctx.transaction,
    );
  }

  /**
   * Remove the object from S3/MinIO only once the rows are gone for good. If
   * the transaction rolls back, the item stays in the trash with its file
   * intact. A failed S3
   * delete only leaves an orphaned object; it never undoes the purge.
   */
  private deleteFromStorageAfterCommit(
    key: string,
    transaction: Transaction,
  ): void {
    transaction.afterCommit(async () => {
      try {
        await this.deleteFileUseCase.execute({ key });
        this.logger.debug(`Deleted file ${key} from storage`);
      } catch (error) {
        this.logger.error(
          `Failed to delete file ${key} from storage: ${error.message}`,
        );
      }
    });
  }

  /**
   * Recursively get all subfolder IDs
   */
  private async getAllSubfolderIds(
    parentFolderId: string,
    organizationId: string,
    transaction?: Transaction,
  ): Promise<string[]> {
    const directSubfolders = await this.folderModel
      .scope('onlyDeleted')
      .findAll({
        where: {
          organizationId,
          parentFolderId,
        },
        attributes: ['id'],
        transaction,
      });

    if (directSubfolders.length === 0) {
      return [];
    }

    const directIds = directSubfolders.map((f) => f.id);
    const nestedIds: string[] = [];

    // Recursively get subfolders of each subfolder
    for (const subfolder of directSubfolders) {
      const subfolderIds = await this.getAllSubfolderIds(
        subfolder.id,
        organizationId,
        transaction,
      );
      nestedIds.push(...subfolderIds);
    }

    return [...directIds, ...nestedIds];
  }
}

interface PurgeContext {
  organizationId: string;
  userId: string | null;
  /** One timestamp for everything purged in this call. */
  purgedAt: Date;
  retained: RetainedItem[];
  transaction: Transaction;
}
