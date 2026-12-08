import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { PermanentDeleteUseCase } from './permanent-delete.useCase';
import {
  TrashAccessService,
  departmentIdsOf,
  departmentsInclude,
} from './trash-access.service';

interface Params {
  organizationId: string;
  /** Only what this member can see in the trash is deleted. */
  userId: string;
}

type Response = void;

@Injectable()
export class EmptyTrashUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(EmptyTrashUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    private readonly permanentDeleteUseCase: PermanentDeleteUseCase,
    private readonly trashAccess: TrashAccessService,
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

    const { organizationId, userId } = params;
    const visibility = await this.trashAccess.forMember(
      organizationId,
      userId,
      transaction,
    );

    this.logger.debug(`Emptying trash for organization ${organizationId}`);

    // Find all deleted documents, folders, and versions
    const deletedDocuments = (
      await this.documentModel.scope('onlyDeleted').findAll({
        where: { organizationId },
        include: [departmentsInclude()],
        transaction,
      })
    ).filter((doc) =>
      visibility.canSeeDocument({
        folderId: doc.folderId,
        departmentIds: departmentIdsOf(doc),
      }),
    );

    const deletedFolders = (
      await this.folderModel.scope('onlyDeleted').findAll({
        where: { organizationId },
        transaction,
      })
    ).filter((folder) => visibility.canSeeFolder(folder.id));

    // Only delete versions whose parent document is also deleted or if the version itself is deleted and its document is active
    const deletedVersions = (
      await this.versionModel.scope('onlyDeleted').findAll({
        include: [
          {
            model: Document,
            as: 'document',
            where: { organizationId },
            required: true,
            include: [departmentsInclude()],
          },
        ],
        transaction,
      })
    ).filter((version) =>
      visibility.canSeeDocument({
        folderId: version.document.folderId,
        departmentIds: departmentIdsOf(version.document),
      }),
    );

    this.logger.debug(
      `Found ${deletedDocuments.length} documents, ${deletedFolders.length} folders, and ${deletedVersions.length} versions to permanently delete.`,
    );

    // Permanently delete all documents
    for (const doc of deletedDocuments) {
      await this.permanentDeleteUseCase.execute(
        {
          itemId: doc.id,
          itemType: 'document',
          organizationId,
        },
        transaction,
      );
    }

    // Permanently delete all folders
    for (const folder of deletedFolders) {
      await this.permanentDeleteUseCase.execute(
        {
          itemId: folder.id,
          itemType: 'folder',
          organizationId,
        },
        transaction,
      );
    }

    // Permanently delete all versions
    for (const version of deletedVersions) {
      await this.permanentDeleteUseCase.execute(
        {
          itemId: version.id,
          itemType: 'version',
          organizationId,
        },
        transaction,
      );
    }

    this.logger.debug(`Trash emptied for organization ${organizationId}`);
  }
}
