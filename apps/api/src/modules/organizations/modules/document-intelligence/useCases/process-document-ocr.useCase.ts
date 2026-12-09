import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op, Transaction } from 'sequelize';
import * as path from 'path';
import DocumentContent from '../../../../../database/models/document-content.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { OcrStatus } from '../../../../../shared/enums/ocr-status.enum';
import { TesseractOcrService } from '../services/tesseract-ocr.service';
import { TrackOcrUsageUseCase } from './track-ocr-usage.useCase';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import {
  GetFileUseCase,
  TempFile,
} from '../../../../storage/useCases/getFile.useCase';
import { DocumentContentExtractedPublisher } from '../events/documentContentExtracted.publisher';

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
    private readonly documentContentExtractedPublisher: DocumentContentExtractedPublisher,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      try {
        return await this.sequelize.transaction(async (transaction) => {
          return this.execute(params, transaction);
        });
      } catch (error) {
        // Written after the rollback, or it would be rolled back with it. A
        // caller passing its own transaction records the failure itself
        // (see ExtractDocumentContentListener).
        await this.recordFailure(params.documentVersionId, error);
        throw error;
      }
    }

    const { documentVersionId, storageFileId, organizationId, mimeType } =
      params;

    this.logger.log(
      `Starting OCR processing for document version ${documentVersionId}`,
    );

    let tempFile: TempFile | null = null;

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

      // 3. Stream file from storage to a temp file (not held in memory)
      tempFile = await this.getFileUseCase.downloadToTempFile(storageFile.key, {
        extension: path.extname(storageFile.originalFilename || ''),
      });

      // 4. Process OCR
      this.logger.debug(`Running OCR on file: ${tempFile.path}`);
      const ocrResult = await this.ocrService.processDocument(
        tempFile.path,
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

      // 6. Track usage for billing: only pages that went through OCR. Text
      // read directly (PDF text layer, DOCX, plain text) and placeholders
      // (scanned PDF while OCR of PDFs is not implemented, protected or
      // corrupted file) are neither billed nor recorded as OCR usage.
      if (ocrResult.ocrPages > 0) {
        await this.trackUsageUseCase.execute(
          {
            organizationId,
            documentVersionId,
            pageCount: ocrResult.ocrPages,
          },
          transaction,
        );
      }

      this.logger.debug(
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
          transaction.afterCommit(async () => {
            await this.documentContentExtractedPublisher.execute({
              documentVersionId,
              organizationId,
            });
          });
        }
      } catch (error) {
        this.logger.error(
          `Failed to schedule date extraction task: ${error.message}`,
          error.stack,
        );
        // Don't fail the whole OCR operation if scheduling fails
      }
    } catch (error) {
      this.logger.error(
        `Error processing OCR for document version ${documentVersionId}: ${error.message}`,
        error.stack,
      );

      throw error;
    } finally {
      await tempFile
        ?.cleanup()
        .catch((cleanupError) =>
          this.logger.error(
            `Failed to clean up temp file: ${cleanupError.message}`,
          ),
        );
    }
  }

  private async recordFailure(documentVersionId: string, error: unknown) {
    try {
      await this.documentContentModel.update(
        {
          ocrStatus: OcrStatus.FAILED,
          errorMessage: error instanceof Error ? error.message : String(error),
        },
        {
          where: {
            documentVersionId,
            ocrStatus: { [Op.ne]: OcrStatus.COMPLETED },
          },
        },
      );
    } catch (updateError) {
      this.logger.error(`Failed to update error status: ${updateError}`);
    }
  }
}
