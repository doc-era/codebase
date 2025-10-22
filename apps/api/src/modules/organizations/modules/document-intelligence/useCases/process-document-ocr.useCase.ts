import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import DocumentContent from '../../../../../database/models/document-content.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { OcrStatus } from '../../../../../shared/enums/ocr-status.enum';
import { TesseractOcrService } from '../services/tesseract-ocr.service';
import { TrackOcrUsageUseCase } from './track-ocr-usage.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { ScheduleTaskUseCase } from '../../../../tasks/useCases/schedule-task.useCase';
import { TaskType } from '../../../../../shared/enums/task-type.enum';

type Params = {
  documentVersionId: string;
  storageFileId: string;
  organizationId: string;
  mimeType: string;
};

type Response = void;

@Injectable()
export class ProcessDocumentOcrUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ProcessDocumentOcrUseCase.name);

  constructor(
    @InjectModel(DocumentContent)
    private readonly documentContentModel: typeof DocumentContent,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    private readonly ocrService: TesseractOcrService,
    private readonly trackUsageUseCase: TrackOcrUsageUseCase,
    private readonly getFileUseCase: GetFileUseCase,
    private readonly sequelize: Sequelize,
    private readonly scheduleTaskUseCase: ScheduleTaskUseCase,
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

    const { documentVersionId, storageFileId, organizationId, mimeType } =
      params;

    this.logger.log(
      `Starting OCR processing for document version ${documentVersionId}`,
    );

    let tempFilePath: string | null = null;

    try {
      // 1. Update status to 'processing'
      const documentContent = await this.documentContentModel.findOne({
        where: { documentVersionId },
        transaction,
      });

      if (!documentContent) {
        throw new NotFoundException(
          `Document content not found for version ${documentVersionId}`,
        );
      }

      await documentContent.update(
        {
          ocrStatus: OcrStatus.PROCESSING,
        },
        { transaction },
      );

      // 2. Get storage file info
      const storageFile = await this.storageFileModel.findByPk(storageFileId);
      if (!storageFile) {
        throw new NotFoundException(`Storage file not found: ${storageFileId}`);
      }

      // 3. Download file from storage to temp directory
      const tempDir = os.tmpdir();
      const fileExtension = path.extname(storageFile.originalFilename || '');
      tempFilePath = path.join(
        tempDir,
        `ocr-${documentVersionId}${fileExtension}`,
      );

      this.logger.log(`Downloading file to: ${tempFilePath}`);
      const fileBuffer = await this.getFileUseCase.execute({
        key: storageFile.key,
      });
      fs.writeFileSync(tempFilePath, fileBuffer);

      // 4. Process OCR
      this.logger.log(`Running OCR on file: ${tempFilePath}`);
      const ocrResult = await this.ocrService.processDocument(
        tempFilePath,
        mimeType,
      );

      // 5. Save results to database
      await documentContent.update(
        {
          extractedText: ocrResult.text,
          ocrStatus: OcrStatus.COMPLETED,
          ocrConfidence: ocrResult.confidence,
          pageCount: ocrResult.pageCount,
          language: ocrResult.language,
          processingTimeMs: ocrResult.processingTimeMs,
          errorMessage: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        { transaction },
      );

      // 6. Track usage for billing
      await this.trackUsageUseCase.execute(
        {
          organizationId,
          documentVersionId,
          pageCount: ocrResult.pageCount,
        },
        transaction,
      );

      this.logger.log(
        `OCR completed successfully for document version ${documentVersionId}. ` +
          `Extracted ${ocrResult.text.length} characters from ${ocrResult.pageCount} pages.`,
      );

      // 7. Schedule date extraction task
      try {
        // Get the user who created the document version to use as task creator
        const documentVersion = await this.documentVersionModel.findByPk(
          documentVersionId,
          { transaction },
        );

        if (documentVersion) {
          const document = await this.sequelize.models.Document.findByPk(
            documentVersion.documentId,
            { attributes: ['createdByUserId'], transaction },
          );

          if (document && document.get('createdByUserId')) {
            await this.scheduleTaskUseCase.execute({
              taskType: TaskType.EXTRACT_DOCUMENT_DATES,
              scheduledAt: new Date(),
              payload: {
                documentVersionId,
                organizationId,
              },
              priority: 4,
              maxRetries: 2,
              createdBy: document.get('createdByUserId') as string,
            });

            this.logger.log(
              `Scheduled date extraction task for document version ${documentVersionId}`,
            );
          }
        }
      } catch (error) {
        this.logger.error(
          `Failed to schedule date extraction task: ${error.message}`,
          error.stack,
        );
        // Don't fail the whole OCR operation if scheduling fails
      }

      // 8. Clean up temp file
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
        this.logger.log(`Cleaned up temp file: ${tempFilePath}`);
      }
    } catch (error) {
      this.logger.error(
        `Error processing OCR for document version ${documentVersionId}: ${error.message}`,
        error.stack,
      );

      // Mark as failed in database
      try {
        await this.documentContentModel.update(
          {
            ocrStatus: OcrStatus.FAILED,
            errorMessage: error.message,
          },
          {
            where: { documentVersionId },
            transaction,
          },
        );
      } catch (updateError) {
        this.logger.error(
          `Failed to update error status: ${updateError.message}`,
        );
      }

      // Clean up temp file even on error
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch (cleanupError) {
          this.logger.error(
            `Failed to clean up temp file: ${cleanupError.message}`,
          );
        }
      }

      throw error;
    }
  }
}
