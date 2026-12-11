import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { DeleteFileUseCase } from '../../../../../storage/useCases/deleteFile.useCase';

type Params = {
  documentId: string;
  versionId: string;
  organizationId: string;
  userId: string;
};

type Response = void;

@Injectable()
export class DeleteVersionUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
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

    const { documentId, versionId, organizationId, userId } = params;

    // Validate document exists and is not deleted
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId, deletedAt: null },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Find the version (not deleted)
    const version = await this.versionModel.findOne({
      where: { id: versionId, documentId, deletedAt: null },
      transaction,
    });

    if (!version) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.documents.versionNotFound',
      );
    }

    // Validate user is the author
    if (version.uploadedByUserId !== userId) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.documents.onlyAuthorCanDeleteVersion',
      );
    }

    // Count total ACTIVE versions (not deleted)
    const totalActiveVersions = await this.versionModel.count({
      where: { documentId, deletedAt: null },
      transaction,
    });

    // Must keep at least one active version
    if (totalActiveVersions <= 1) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.documents.cannotDeleteOnlyVersion',
      );
    }

    // Soft delete version
    await version.update(
      {
        deletedAt: new Date(),
        deletedByUserId: userId,
      },
      { transaction },
    );
  }
}
