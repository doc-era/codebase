import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { CheckProductActiveUseCase } from '../../../products/useCases/check-product-active.useCase';

type Params = {
  folderId: string;
  organizationId: string;
  userId: string;
  /** Caller's membership id, already loaded by OrganizationPermissionsGuard; looked up when absent. */
  memberId?: string;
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
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(CustomerSettings)
    private readonly customerSettingsModel: typeof CustomerSettings,
    private readonly deleteFileUseCase: DeleteFileUseCase,
    private readonly checkFolderAccessUseCase: CheckFolderAccessUseCase,
    private readonly checkProductActiveUseCase: CheckProductActiveUseCase,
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

    // Validate folder exists and is not already deleted
    const folder = await this.folderModel.scope('withDeleted').findOne({
      where: { id: folderId, organizationId },
      transaction,
    });

    if (!folder) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.documents.folderNotFound',
      );
    }

    if (folder.deletedAt) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.folders.alreadyInTrash',
      );
    }

    await this.assertNotClientFoldersParent(
      folderId,
      organizationId,
      transaction,
    );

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
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.folders.noPermissionDelete',
      );
    }

    // Get member ID for soft delete tracking
    const member = params.memberId
      ? { id: params.memberId }
      : await this.memberModel.findOne({
          where: { userId, organizationId },
          transaction,
        });

    if (!member) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.documents.orgMemberNotFound',
      );
    }

    this.logger.debug(
      `Moving folder ${folderId} to trash with all subfolders and documents`,
    );

    // Soft delete folder and all subfolders/documents recursively
    await this.softDeleteFolderRecursive(
      folderId,
      organizationId,
      { memberId: member.id, userId },
      transaction,
    );

    this.logger.debug(
      `Successfully moved folder ${folderId} to trash with all subfolders and documents`,
    );
  }

  /**
   * The client-folders parent (and its ancestors) can't be trashed while the
   * option is enabled, since client folders are created inside it. Not
   * enforced when the Clientes product is off: the setting can't be changed
   * then, so the folder would be stuck.
   */
  private async assertNotClientFoldersParent(
    folderId: string,
    organizationId: string,
    transaction: Transaction,
  ): Promise<void> {
    // Share lock: an enable in flight (which updates this row) waits for this
    // trash, or this trash waits for it and sees the option on.
    const settings = await this.customerSettingsModel.findOne({
      where: { organizationId },
      lock: transaction.LOCK.SHARE,
      transaction,
    });
    const parentId = settings?.clientFoldersParentFolderId;
    if (!settings?.clientFoldersEnabled || !parentId) return;

    const customerProductActive = await this.checkProductActiveUseCase.execute(
      { organizationId, productSlug: 'customer-management' },
      transaction,
    );
    if (!customerProductActive) return;

    const visited = new Set<string>();
    let currentId: string | null = parentId;
    while (currentId && !visited.has(currentId)) {
      if (currentId === folderId) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'errors.folders.usedAsCustomerFolder',
        );
      }
      visited.add(currentId);
      const current: DocumentFolder | null = await this.folderModel
        .scope('withDeleted')
        .findOne({
          where: { id: currentId, organizationId },
          attributes: ['id', 'parentFolderId'],
          transaction,
        });
      currentId = current?.parentFolderId ?? null;
    }
  }

  /**
   * Recursively soft delete folder and all its contents
   */
  private async softDeleteFolderRecursive(
    folderId: string,
    organizationId: string,
    deletedBy: { memberId: string; userId: string },
    transaction?: Transaction,
  ): Promise<void> {
    const { memberId, userId } = deletedBy;
    // Get all subfolders
    const subfolders = await this.folderModel.scope('withDeleted').findAll({
      where: { parentFolderId: folderId, organizationId, deletedAt: null },
      transaction,
    });

    // Recursively soft delete subfolders
    for (const subfolder of subfolders) {
      await this.softDeleteFolderRecursive(
        subfolder.id,
        organizationId,
        deletedBy,
        transaction,
      );
    }

    // Soft delete all documents in this folder (and their versions)
    const documents = await this.documentModel.findAll({
      where: { folderId, deletedAt: null },
      transaction,
    });

    for (const document of documents) {
      await document.update(
        {
          deletedAt: new Date(),
          deletedByMemberId: memberId,
        },
        { transaction },
      );

      // Soft delete all versions of this document (versions record the
      // user, not the membership: deleted_by_user_id references users)
      await this.versionModel.update(
        { deletedAt: new Date(), deletedByUserId: userId },
        { where: { documentId: document.id, deletedAt: null }, transaction },
      );
    }

    // Soft delete the folder itself
    await this.folderModel.update(
      { deletedAt: new Date(), deletedByMemberId: memberId },
      { where: { id: folderId }, transaction },
    );
  }
}
