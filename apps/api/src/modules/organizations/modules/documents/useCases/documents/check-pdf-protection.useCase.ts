import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { GetFileUseCase } from '../../../../../storage/useCases/getFile.useCase';
import { checkPdfProtection } from '../../../../../../shared/utils/pdf-protection';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';

type Params = {
  documentVersionId: string;
  storageFileId: string;
};

type Response = void;

/**
 * Use case for checking if a PDF document is password-protected
 * and updating the document version record with this information
 */
@Injectable()
export class CheckPdfProtectionUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CheckPdfProtectionUseCase.name);

  constructor(
    private readonly getFileUseCase: GetFileUseCase,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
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

    const { documentVersionId, storageFileId } = params;

    this.logger.log(
      `Checking PDF protection for document version ${documentVersionId}`,
    );

    try {
      // Get storage file info
      const storageFile = await this.storageFileModel.findByPk(storageFileId, {
        transaction,
      });

      if (!storageFile) {
        this.logger.warn(`Storage file ${storageFileId} not found`);
        return;
      }

      // pdf-lib parses from memory, so the file is read straight into a
      // buffer (writing it to a temp file first only added disk I/O).
      const fileBuffer = await this.getFileUseCase.execute({
        key: storageFile.key,
      });

      // Check if PDF is password-protected
      const { isProtected, loadError } = await checkPdfProtection(fileBuffer);
      if (loadError && !isProtected) {
        this.logger.warn(
          `PDF load warning (assuming not protected): ${loadError.message}`,
        );
      }

      // Update document version with protection status
      await this.documentVersionModel.update(
        {
          isPasswordProtected: isProtected,
        },
        {
          where: { id: documentVersionId },
          transaction,
        },
      );

      if (isProtected) {
        this.logger.warn(
          `Document version ${documentVersionId} is password-protected`,
        );
      } else {
        this.logger.debug(
          `Document version ${documentVersionId} is not password-protected`,
        );
      }
    } catch (error) {
      // Log error but don't throw - this is a supplementary feature
      this.logger.error(
        `Error checking PDF protection for document version ${documentVersionId}: ${error.message}`,
        error.stack,
      );
    }
  }
}
