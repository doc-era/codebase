import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import DocumentContent from '../../../../../../database/models/document-content.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { OcrStatus } from '../../../../../../shared/enums/ocr-status.enum';
import { TaskType } from '../../../../../../shared/enums/task-type.enum';
import { CheckProductActiveUseCase } from '../../../document-intelligence/useCases/check-product-active.useCase';
import { ScheduleTaskUseCase } from '../../../../../tasks/useCases/schedule-task.useCase';

type Params = {
  organizationId: string;
  name: string;
  description?: string;
  folderId?: string;
  departmentIds?: string[];
  storageFileId?: string;
  dates?: Array<{ label: string; date: string }>;
  createdByUserId: string;
};

type Response = {
  id: string;
  organizationId: string;
  folderId: string | null;
  name: string;
  description: string | null;
  createdByUserId: string;
  departments: Array<{
    id: string;
    name: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateDocumentUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CreateDocumentUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(DocumentContent)
    private readonly documentContentModel: typeof DocumentContent,
    @InjectModel(OrganizationDepartment)
    private readonly departmentModel: typeof OrganizationDepartment,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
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
      organizationId,
      name,
      description,
      folderId,
      departmentIds,
      storageFileId,
      dates,
      createdByUserId,
    } = params;

    // Validate storage file if provided
    let storageFile: StorageFile | null = null;
    if (storageFileId) {
      storageFile = await this.storageFileModel.findByPk(storageFileId, {
        transaction,
      });

      if (!storageFile) {
        throw new NotFoundException('Arquivo não encontrado');
      }
    }

    // Validate folder if provided
    if (folderId) {
      const folder = await this.folderModel.findOne({
        where: { id: folderId, organizationId },
        transaction,
      });

      if (!folder) {
        throw new NotFoundException('Pasta não encontrada');
      }
    }

    // Validate departments if provided
    let departments: OrganizationDepartment[] = [];
    if (departmentIds && departmentIds.length > 0) {
      departments = await this.departmentModel.findAll({
        where: { id: departmentIds, organizationId },
        transaction,
      });

      if (departments.length !== departmentIds.length) {
        throw new BadRequestException('Um ou mais departamentos inválidos');
      }
    }

    // Create document
    const document = await this.documentModel.create(
      {
        organizationId,
        folderId: folderId || null,
        name,
        description: description || null,
        createdByUserId,
      },
      { transaction },
    );

    // Associate departments if provided
    if (departments.length > 0) {
      await document.$set('departments', departments, { transaction });
    }

    // Create first version if storage file provided
    if (storageFile) {
      const version = await this.versionModel.create(
        {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: createdByUserId,
          uploadNotes: 'Versão inicial',
        },
        { transaction },
      );

      // Check if organization has "Busca Inteligente" product active
      const hasIntelligence = await this.checkProductActiveUseCase.execute({
        organizationId,
        productSlug: 'document-intelligence',
      });

      if (hasIntelligence) {
        this.logger.log(
          `Organization ${organizationId} has OCR product active, scheduling OCR processing`,
        );

        // Create document content record with pending status
        await this.documentContentModel.create(
          {
            documentVersionId: version.id,
            ocrStatus: OcrStatus.PENDING,
          },
          { transaction },
        );

        await this.scheduleTaskUseCase.execute({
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
          createdBy: createdByUserId,
        });
      } else {
        this.logger.debug(
          `Organization ${organizationId} does not have OCR product active`,
        );
      }
    }

    // Create dates if provided
    if (dates && dates.length > 0) {
      // DATEONLY expects string in YYYY-MM-DD format to avoid timezone issues
      await this.documentDateModel.bulkCreate(
        dates.map((dateItem) => ({
          documentId: document.id,
          label: dateItem.label,
          date: dateItem.date as any,
          createdByUserId,
        })),
        { transaction },
      );
    }

    // Load departments for response
    await document.reload({
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    // Get the member ID of the creator to schedule notification task
    const creatorMember = await this.memberModel.findOne({
      where: {
        userId: createdByUserId,
        organizationId,
      },
      transaction,
    });

    if (creatorMember) {
      // Schedule task to send notifications to members with access
      await this.scheduleTaskUseCase.execute({
        taskType: TaskType.SEND_DOCUMENT_NOTIFICATIONS,
        scheduledAt: new Date(),
        payload: {
          documentId: document.id,
          organizationId,
          createdByMemberId: creatorMember.id,
        },
        priority: 3,
        maxRetries: 3,
        createdBy: createdByUserId,
      });

      this.logger.log(
        `Scheduled document notifications task for document ${document.id}`,
      );
    } else {
      this.logger.warn(
        `Creator member not found for user ${createdByUserId} in organization ${organizationId}`,
      );
    }

    return {
      id: document.id,
      organizationId: document.organizationId,
      folderId: document.folderId,
      name: document.name,
      description: document.description,
      createdByUserId: document.createdByUserId,
      departments: document.departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
      })),
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
  }
}
