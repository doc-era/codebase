import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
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
    const { documentId, versionId, organizationId, userId } = params;

    const shouldCommit = !transaction;
    const trans = transaction || (await this.sequelize.transaction());

    try {
      // Validate document exists and belongs to organization
      const document = await this.documentModel.findOne({
        where: { id: documentId, organizationId },
        transaction: trans,
      });

      if (!document) {
        throw new NotFoundException('Documento não encontrado');
      }

      // Find the version
      const version = await this.versionModel.findOne({
        where: { id: versionId, documentId },
        include: [
          {
            model: StorageFile,
            as: 'storageFile',
          },
        ],
        transaction: trans,
      });

      if (!version) {
        throw new NotFoundException('Versão não encontrada');
      }

      // Validate user is the author
      if (version.uploadedByUserId !== userId) {
        throw new ForbiddenException('Apenas o autor da versão pode excluí-la');
      }

      // Count total versions
      const totalVersions = await this.versionModel.count({
        where: { documentId },
        transaction: trans,
      });

      // Must keep at least one version
      if (totalVersions <= 1) {
        throw new BadRequestException(
          'Não é possível excluir a única versão do documento',
        );
      }

      // Get storage file info before deleting version
      const storageFileKey = version.storageFile.key;
      const storageFileId = version.storageFile.id;

      // Delete version from database (CASCADE will handle relations)
      await version.destroy({ transaction: trans });

      // Delete file from S3
      await this.deleteFileUseCase.execute({ key: storageFileKey });

      // Delete storage file record
      await this.storageFileModel.destroy({
        where: { id: storageFileId },
        transaction: trans,
      });

      if (shouldCommit) {
        await trans.commit();
      }
    } catch (error) {
      if (shouldCommit) {
        await trans.rollback();
      }
      throw error;
    }
  }
}
