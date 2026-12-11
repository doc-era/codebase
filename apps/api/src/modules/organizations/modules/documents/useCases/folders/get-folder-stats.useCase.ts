import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import Document from '../../../../../../database/models/document.model';

type Params = {
  folderId: string;
  organizationId: string;
};

type Response = {
  foldersCount: number;
  documentsCount: number;
};

@Injectable()
export class GetFolderStatsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { folderId, organizationId } = params;

    // Validate folder exists
    const folder = await this.folderModel.findOne({
      where: { id: folderId, organizationId },
    });

    if (!folder) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.documents.folderNotFound',
      );
    }

    // Get all subfolders recursively
    const allFolderIds = await this.getAllSubfolderIds(
      folderId,
      organizationId,
    );

    // Count subfolders (excluding the main folder)
    const foldersCount = allFolderIds.length;

    // Count documents in all folders (including main folder)
    const folderIdsToCheck = [folderId, ...allFolderIds];
    const documentsCount = await this.documentModel.count({
      where: {
        organizationId,
        folderId: folderIdsToCheck,
      },
    });

    return {
      foldersCount,
      documentsCount,
    };
  }

  /**
   * Recursively get all subfolder IDs
   */
  private async getAllSubfolderIds(
    parentFolderId: string,
    organizationId: string,
  ): Promise<string[]> {
    const directSubfolders = await this.folderModel.findAll({
      where: {
        organizationId,
        parentFolderId,
      },
      attributes: ['id'],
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
      );
      nestedIds.push(...subfolderIds);
    }

    return [...directIds, ...nestedIds];
  }
}
