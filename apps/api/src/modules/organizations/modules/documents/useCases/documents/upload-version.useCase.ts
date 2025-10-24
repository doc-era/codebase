import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentContent from '../../../../../../database/models/document-content.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { OcrStatus } from '../../../../../../shared/enums/ocr-status.enum';
import { TaskType } from '../../../../../../shared/enums/task-type.enum';
import { CheckProductActiveUseCase } from '../../../document-intelligence/useCases/check-product-active.useCase';
import { ScheduleTaskUseCase } from '../../../../../tasks/useCases/schedule-task.useCase';

type Params = {
  documentId: string;
  organizationId: string;
  storageFileId: string;
  uploadedByUserId: string;
  uploadNotes?: string;
};

type Response = {
  id: string;
  documentId: string;
  versionNumber: number;
  storageFileId: string;
  uploadedByUserId: string;
  uploadNotes: string | null;
  createdAt: Date;
  storageFile: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
  };
};

@Injectable()
export class UploadVersionUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(UploadVersionUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(DocumentContent)
    private readonly documentContentModel: typeof DocumentContent,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    private readonly sequelize: Sequelize,
    private readonly checkProductActiveUseCase: CheckProductActiveUseCase,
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

    const {
      documentId,
      organizationId,
      storageFileId,
      uploadedByUserId,
      uploadNotes,
    } = params;

    // Validate document exists
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado');
    }

    // Validate storage file exists
    const storageFile = await this.storageFileModel.findOne({
      where: { id: storageFileId },
      transaction,
    });

    if (!storageFile) {
      throw new BadRequestException('Arquivo de armazenamento não encontrado');
    }

    // Get the latest version number
    const latestVersion = await this.versionModel.findOne({
      where: { documentId },
      order: [['version_number', 'DESC']],
      transaction,
    });

    const newVersionNumber = latestVersion
      ? latestVersion.versionNumber + 1
      : 1;

    // Create new version
    const version = await this.versionModel.create(
      {
        documentId,
        versionNumber: newVersionNumber,
        storageFileId,
        uploadedByUserId,
        uploadNotes: uploadNotes || null,
      },
      { transaction },
    );

    // Load storage file for response
    await version.reload({
      include: [
        {
          model: StorageFile,
          as: 'storageFile',
        },
      ],
      transaction,
    });

    // Check if organization has "Busca Inteligente" product active
    const hasIntelligence = await this.checkProductActiveUseCase.execute({
      organizationId,
      productSlug: 'document-intelligence',
    });

    if (hasIntelligence) {
      this.logger.log(
        `Organization ${organizationId} has OCR product active, scheduling OCR processing for new version`,
      );

      // Create document content record with pending status
      await this.documentContentModel.create(
        {
          documentVersionId: version.id,
          ocrStatus: OcrStatus.PENDING,
        },
        { transaction },
      );

      await this.scheduleTaskUseCase.execute(
        {
          taskType: TaskType.PROCESS_DOCUMENT_OCR,
          scheduledAt: new Date(),
          payload: {
            documentVersionId: version.id,
            storageFileId: storageFile.id,
            organizationId,
            mimeType: storageFile.mimeType,
          },
          priority: 5,
          maxRetries: 3,
          createdBy: uploadedByUserId,
        },
        transaction,
      );
    } else {
      this.logger.debug(
        `Organization ${organizationId} does not have OCR product active`,
      );
    }

    return {
      id: version.id,
      documentId: version.documentId,
      versionNumber: version.versionNumber,
      storageFileId: version.storageFileId,
      uploadedByUserId: version.uploadedByUserId,
      uploadNotes: version.uploadNotes,
      createdAt: version.createdAt,
      storageFile: {
        id: version.storageFile.id,
        originalName: version.storageFile.originalFilename,
        mimeType: version.storageFile.mimeType,
        size: version.storageFile.size,
      },
    };
  }
}
