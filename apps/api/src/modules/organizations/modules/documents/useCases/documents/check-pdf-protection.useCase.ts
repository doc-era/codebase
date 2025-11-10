import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { PDFDocument } from 'pdf-lib';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { GetFileUseCase } from '../../../../../storage/useCases/getFile.useCase';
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

    let tempFilePath: string | null = null;

    try {
      // Get storage file info
      const storageFile = await this.storageFileModel.findByPk(storageFileId, {
        transaction,
      });

      if (!storageFile) {
        this.logger.warn(`Storage file ${storageFileId} not found`);
        return;
      }

      // Download file to temp directory
      const tempDir = os.tmpdir();
      const fileExtension = path.extname(storageFile.originalFilename || '');
      tempFilePath = path.join(
        tempDir,
        `pdf-protection-check-${documentVersionId}${fileExtension}`,
      );

      this.logger.debug(`Downloading file to: ${tempFilePath}`);
      const fileBuffer = await this.getFileUseCase.execute({
        key: storageFile.key,
      });
      fs.writeFileSync(tempFilePath, fileBuffer);

      // Check if PDF is password-protected
      const isProtected = await this.checkPdfProtection(tempFilePath);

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
    } finally {
      // Clean up temp file
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
          this.logger.debug(`Cleaned up temp file: ${tempFilePath}`);
        } catch (cleanupError) {
          this.logger.error(
            `Failed to clean up temp file: ${cleanupError.message}`,
          );
        }
      }
    }
  }

  /**
   * Check if a PDF file is password-protected using pdf-lib
   * @param filePath Path to the PDF file
   * @returns true if the PDF is password-protected, false otherwise
   */
  private async checkPdfProtection(filePath: string): Promise<boolean> {
    try {
      const dataBuffer = fs.readFileSync(filePath);

      // Try to load PDF with pdf-lib
      try {
        await PDFDocument.load(dataBuffer, { ignoreEncryption: false });
        // If we get here, PDF is not protected
        return false;
      } catch (loadError) {
        // Check if error is related to encryption
        const errorMessage = loadError.message?.toLowerCase() || '';

        if (
          errorMessage.includes('encrypt') ||
          errorMessage.includes('password') ||
          errorMessage.includes('protected')
        ) {
          // PDF is encrypted
          this.logger.debug(`PDF is encrypted: ${loadError.message}`);
          return true;
        }

        // Some other error - assume not protected
        this.logger.warn(
          `PDF load warning (assuming not protected): ${loadError.message}`,
        );
        return false;
      }
    } catch (error) {
      // File read error or other critical error
      this.logger.error(
        `Error reading PDF file: ${error.message}`,
        error.stack,
      );
      // Default to not protected
      return false;
    }
  }
}
