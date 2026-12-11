import { withFolderNameConflict } from '../folders/folder-name-conflict';
import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';

interface Params {
  itemId: string;
  itemType: 'document' | 'folder' | 'version';
  organizationId: string;
}

type Response = void;

@Injectable()
export class RestoreItemUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(RestoreItemUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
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

    if (itemType === 'document') {
      await this.restoreDocument(itemId, organizationId, transaction);
    } else if (itemType === 'folder') {
      await this.restoreFolderRecursive(itemId, organizationId, transaction);
    } else if (itemType === 'version') {
      await this.restoreVersion(itemId, organizationId, transaction);
    }
  }

  private async restoreDocument(
    documentId: string,
    organizationId: string,
    transaction: Transaction,
  ): Promise<void> {
    const document = await this.documentModel.scope('onlyDeleted').findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.trash.documentNotFound',
      );
    }

    // A document whose folder is still in the trash (or gone) goes back to
    // the root; left in a trashed folder it would be live but unreachable.
    let folderId = document.folderId;
    if (folderId) {
      const folder = await this.folderModel.findOne({
        where: { id: folderId, organizationId, deletedAt: null },
        transaction,
      });

      if (!folder) {
        folderId = null;
      }
    }

    // Restore document (folderId must be in the update: instance.update only
    // saves the fields it is given)
    await document.update(
      {
        folderId,
        deletedAt: null,
        deletedByMemberId: null,
      },
      { transaction },
    );

    // Restore ALL versions of this document
    await this.versionModel.update(
      { deletedAt: null, deletedByUserId: null },
      {
        // Versions purged on their own (sent for signature) stay purged.
        where: { documentId, deletedAt: { [Op.ne]: null }, purgedAt: null },
        transaction,
      },
    );

    this.logger.debug(`Restored document ${documentId} and all its versions`);
  }

  private async restoreVersion(
    versionId: string,
    organizationId: string,
    transaction: Transaction,
  ): Promise<void> {
    const version = await this.versionModel.scope('onlyDeleted').findOne({
      where: { id: versionId },
      include: [
        {
          model: Document,
          as: 'document',
          where: { organizationId, deletedAt: null }, // Document must be active
          required: true,
        },
      ],
      transaction,
    });

    if (!version) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.trash.versionOrDocumentDeleted',
      );
    }

    // Restore version
    await version.update(
      {
        deletedAt: null,
        deletedByUserId: null,
      },
      { transaction },
    );

    this.logger.debug(`Restored version ${versionId}`);
  }

  private async restoreFolderRecursive(
    folderId: string,
    organizationId: string,
    transaction: Transaction,
  ): Promise<void> {
    const folder = await this.folderModel.scope('onlyDeleted').findOne({
      where: { id: folderId, organizationId },
      transaction,
    });

    if (!folder) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.trash.folderNotFound',
      );
    }

    // A folder whose parent is still in the trash goes back to the root.
    // Left under it, it would be unreachable and then removed with the
    // parent's purge (parent_folder_id is ON DELETE CASCADE).
    let parentFolderId = folder.parentFolderId;
    if (parentFolderId) {
      const parentFolder = await this.folderModel.findOne({
        where: { id: parentFolderId, organizationId, deletedAt: null },
        transaction,
      });

      if (!parentFolder) {
        parentFolderId = null;
      }
    }

    // Restore folder (parentFolderId must be in the update: instance.update
    // only saves the fields it is given)
    await withFolderNameConflict(() =>
      folder.update(
        {
          parentFolderId,
          deletedAt: null,
          deletedByMemberId: null,
        },
        { transaction },
      ),
    );

    // Restore all documents in this folder (and their versions)
    const documents = await this.documentModel.scope('onlyDeleted').findAll({
      where: { folderId, organizationId },
      transaction,
    });

    for (const document of documents) {
      await document.update(
        {
          deletedAt: null,
          deletedByMemberId: null,
        },
        { transaction },
      );

      // Restore all versions
      await this.versionModel.update(
        { deletedAt: null, deletedByUserId: null },
        {
          where: {
            documentId: document.id,
            deletedAt: { [Op.ne]: null },
            purgedAt: null,
          },
          transaction,
        },
      );
    }

    // Restore all subfolders recursively
    const subfolders = await this.folderModel.scope('onlyDeleted').findAll({
      where: { parentFolderId: folderId, organizationId },
      transaction,
    });

    for (const subfolder of subfolders) {
      await this.restoreFolderRecursive(
        subfolder.id,
        organizationId,
        transaction,
      );
    }

    this.logger.debug(`Restored folder ${folderId} and all its contents`);
  }
}
