import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';

type Params = {
  documentId: string;
  organizationId: string;
  userId: string;
  /** Caller's membership id, already loaded by OrganizationPermissionsGuard; looked up when absent. */
  memberId?: string;
};

type Response = void;

@Injectable()
export class DeleteDocumentUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(DeleteDocumentUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly deleteFileUseCase: DeleteFileUseCase,
    private readonly sequelize: Sequelize,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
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

    const { documentId, organizationId, userId } = params;

    // Validate document exists and is not already deleted
    const document = await this.documentModel.scope('withDeleted').findOne({
      where: { id: documentId, organizationId },
      include: [
        {
          model: DocumentVersion,
          as: 'versions',
          required: false,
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
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    if (document.deletedAt) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.documents.alreadyInTrash',
      );
    }

    const { hasAccess } = await this.checkDocumentAccessUseCase.execute(
      {
        documentId,
        userId,
        organizationId,
      },
      transaction,
    );

    if (!hasAccess) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.documents.noPermissionDelete',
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
      `Moving document ${documentId} to trash with ${document.versions.length} versions`,
    );

    // Soft delete document and all its versions
    await document.update(
      {
        deletedAt: new Date(),
        deletedByMemberId: member.id,
      },
      { transaction },
    );

    // Soft delete all versions (implicitly makes them inaccessible)
    await this.versionModel.update(
      {
        deletedAt: new Date(),
        deletedByUserId: userId,
      },
      { where: { documentId, deletedAt: null }, transaction },
    );

    this.logger.debug(
      `Successfully moved document ${documentId} and ${document.versions.length} versions to trash`,
    );
  }
}
