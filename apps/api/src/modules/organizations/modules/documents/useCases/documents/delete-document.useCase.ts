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

    // Validate document exists
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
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

    if (!document) {
      throw new NotFoundException('Documento não encontrado');
    }

    const { hasAccess } = await this.checkDocumentAccessUseCase.execute({
      documentId,
      userId,
      organizationId,
    });

    if (!hasAccess) {
      throw new ForbiddenException(
        'Você não tem permissão para deletar este documento',
      );
    }

    this.logger.log(
      `Deleting document ${documentId} with ${document.versions.length} versions`,
    );

    // Delete all versions and their files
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

    this.logger.log(
      `Successfully deleted document ${documentId} with ${document.versions.length} versions`,
    );
  }
}
