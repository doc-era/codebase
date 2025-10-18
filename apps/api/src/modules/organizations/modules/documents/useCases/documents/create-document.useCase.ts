import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import StorageFile from '../../../../../../database/models/storage-file.model';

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
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(OrganizationDepartment)
    private readonly departmentModel: typeof OrganizationDepartment,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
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

    const shouldCommit = !transaction;
    const trans = transaction || (await this.sequelize.transaction());

    try {
      // Validate storage file if provided
      let storageFile: StorageFile | null = null;
      if (storageFileId) {
        storageFile = await this.storageFileModel.findByPk(storageFileId, {
          transaction: trans,
        });

        if (!storageFile) {
          throw new NotFoundException('Arquivo não encontrado');
        }
      }

      // Validate folder if provided
      if (folderId) {
        const folder = await this.folderModel.findOne({
          where: { id: folderId, organizationId },
          transaction: trans,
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
          transaction: trans,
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
        { transaction: trans },
      );

      // Associate departments if provided
      if (departments.length > 0) {
        await document.$set('departments', departments, { transaction: trans });
      }

      // Create first version if storage file provided
      if (storageFile) {
        await this.versionModel.create(
          {
            documentId: document.id,
            storageFileId: storageFile.id,
            versionNumber: 1,
            uploadedByUserId: createdByUserId,
            uploadNotes: 'Versão inicial',
          },
          { transaction: trans },
        );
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
          { transaction: trans },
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
        transaction: trans,
      });

      if (shouldCommit) {
        await trans.commit();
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
    } catch (error) {
      if (shouldCommit) {
        await trans.rollback();
      }
      throw error;
    }
  }
}
