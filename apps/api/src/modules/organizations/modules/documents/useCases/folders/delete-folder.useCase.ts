import {
  Injectable,
  NotFoundException,
  Logger,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';

type Params = {
  folderId: string;
  organizationId: string;
  userId: string;
};

type Response = void;

@Injectable()
export class DeleteFolderUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(DeleteFolderUseCase.name);

  constructor(
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    private readonly deleteFileUseCase: DeleteFileUseCase,
    private readonly checkFolderAccessUseCase: CheckFolderAccessUseCase,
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

    const { folderId, organizationId, userId } = params;

    // Validate folder exists
    const folder = await this.folderModel.findOne({
      where: { id: folderId, organizationId },
      transaction,
    });

    if (!folder) {
      throw new NotFoundException('Pasta não encontrada');
    }

    // Check if user has access to this folder
    const accessCheck = await this.checkFolderAccessUseCase.execute(
      {
        folderId,
        userId,
        organizationId,
      },
      transaction,
    );

    if (!accessCheck.hasAccess) {
      throw new ForbiddenException(
        'Você não tem permissão para deletar esta pasta',
      );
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
      `Deleting folder ${folderId} with ${allFolderIds.length} subfolders`,
    );

    // Get all documents in all folders
    const documents = await this.documentModel.findAll({
      where: {
        organizationId,
        folderId: allFoldersToDelete,
      },
      include: [
        {
          model: DocumentVersion,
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

    this.logger.log(`Found ${documents.length} documents to delete`);

    // Delete all documents and their files from storage
    for (const document of documents) {
      for (const version of document.versions) {
        if (version.storageFile) {
          // Delete file from S3/MinIO
          try {
            await this.deleteFileUseCase.execute({
              key: version.storageFile.key,
            });
            this.logger.log(
              `Deleted file ${version.storageFile.key} from storage`,
            );
          } catch (error) {
            this.logger.error(
              `Failed to delete file ${version.storageFile.key} from storage: ${error.message}`,
            );
            // Continue with deletion even if S3 delete fails
          }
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
      await this.folderModel.destroy({
        where: { id: subfolderId },
        transaction,
      });
    }

    // Delete main folder
    await folder.destroy({ transaction });

    this.logger.log(
      `Successfully deleted folder ${folderId}: ${allFolderIds.length} subfolders and ${documents.length} documents`,
    );
  }

  /**
   * Recursively get all subfolder IDs
   */
  private async getAllSubfolderIds(
    parentFolderId: string,
    organizationId: string,
    transaction?: Transaction,
  ): Promise<string[]> {
    const directSubfolders = await this.folderModel.findAll({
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
