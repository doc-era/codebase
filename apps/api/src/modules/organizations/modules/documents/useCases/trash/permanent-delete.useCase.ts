import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';

interface Params {
  itemId: string;
  itemType: 'document' | 'folder' | 'version';
  organizationId: string;
}

type Response = void;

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
    private readonly deleteFileUseCase: DeleteFileUseCase,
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
      await this.permanentDeleteDocument(itemId, organizationId, transaction);
    } else if (itemType === 'folder') {
      await this.permanentDeleteFolder(itemId, organizationId, transaction);
    } else if (itemType === 'version') {
      await this.permanentDeleteVersion(itemId, organizationId, transaction);
    }
  }

  private async permanentDeleteDocument(
    documentId: string,
    organizationId: string,
    transaction: Transaction,
  ): Promise<void> {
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
      throw new NotFoundException('Documento não encontrado na lixeira');
    }

    this.logger.log(
      `Permanently deleting document ${documentId} with ${document.versions.length} versions`,
    );

    // Delete all versions and their files from storage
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

    this.logger.debug(
      `Successfully permanently deleted document ${documentId} with ${document.versions.length} versions`,
    );
  }

  private async permanentDeleteFolder(
    folderId: string,
    organizationId: string,
    transaction: Transaction,
  ): Promise<void> {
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

    // Delete all documents and their files from storage
    for (const document of documents) {
      for (const version of document.versions) {
        if (version.storageFile) {
          this.deleteFromStorageAfterCommit(
            version.storageFile.key,
            transaction,
          );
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
    organizationId: string,
    transaction: Transaction,
  ): Promise<void> {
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
      throw new NotFoundException('Versão não encontrada na lixeira');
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

  /**
   * Remove the object from S3/MinIO only once the rows are gone for good. If
   * the transaction rolls back (e.g. a signature request still references the
   * version), the item stays in the trash with its file intact. A failed S3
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
