import { Injectable, NotFoundException, Logger } from '@nestjs/common';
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
      throw new NotFoundException('Documento não encontrado na lixeira');
    }

    // Check if parent folder still exists and is not deleted
    if (document.folderId) {
      const folder = await this.folderModel.findOne({
        where: { id: document.folderId, deletedAt: null },
        transaction,
      });

      if (!folder) {
        document.folderId = null;
      }
    }

    // Restore document
    await document.update(
      {
        deletedAt: null,
        deletedByMemberId: null,
      },
      { transaction },
    );

    // Restore ALL versions of this document
    await this.versionModel.update(
      { deletedAt: null, deletedByUserId: null },
      { where: { documentId, deletedAt: { [Op.ne]: null } }, transaction },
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
      throw new NotFoundException(
        'Versão não encontrada na lixeira ou documento foi deletado',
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
      throw new NotFoundException('Pasta não encontrada na lixeira');
    }

    // Check if parent folder exists and is not deleted
    if (folder.parentFolderId) {
      const parentFolder = await this.folderModel.findOne({
        where: { id: folder.parentFolderId, deletedAt: null },
        transaction,
      });

      if (!parentFolder) {
        folder.parentFolderId = null;
      }
    }

    // Restore folder
    await folder.update(
      {
        deletedAt: null,
        deletedByMemberId: null,
      },
      { transaction },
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
          where: { documentId: document.id, deletedAt: { [Op.ne]: null } },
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
