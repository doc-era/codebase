import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { DocumentType } from '../../../../../../database/models/document-type.model';
import { DocumentDocumentType } from '../../../../../../database/models/document-document-type.model';
import { DocumentVersionCreatedPublisher } from '../../events/documentVersionCreated.publisher';
import { DocumentCreatedPublisher } from '../../events/documentCreated.publisher';
import { RecalculateDocumentDepartmentsPublisher } from '../../events/recalculate-document-departments.publisher';

/**
 * Who creates the document (and uploads its first version): a member's user,
 * or a client's portal account. Exactly one.
 */
type Creator =
  | { createdByUserId: string; createdByCustomerAccountId?: undefined }
  | { createdByCustomerAccountId: string; createdByUserId?: undefined };

type Params = Creator & {
  organizationId: string;
  name: string;
  description?: string;
  folderId?: string;
  departmentIds?: string[];
  documentTypeIds?: string[];
  storageFileId?: string;
  dates?: Array<{ label: string; date: string }>;
  /** Caller's membership id, already loaded by OrganizationPermissionsGuard; looked up when absent. */
  memberId?: string;
};

type Response = {
  id: string;
  organizationId: string;
  folderId: string | null;
  name: string;
  description: string | null;
  createdByUserId: string | null;
  createdByCustomerAccountId: string | null;
  departments: Array<{
    id: string;
    name: string;
  }>;
  versionId?: string;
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
    @InjectModel(OrganizationDepartment)
    private readonly departmentModel: typeof OrganizationDepartment,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(DocumentType)
    private readonly documentTypeModel: typeof DocumentType,
    @InjectModel(DocumentDocumentType)
    private readonly documentDocumentTypeModel: typeof DocumentDocumentType,
    private readonly sequelize: Sequelize,
    private readonly documentVersionCreatedPublisher: DocumentVersionCreatedPublisher,
    private readonly documentCreatedPublisher: DocumentCreatedPublisher,
    private readonly recalculateDocumentDepartmentsPublisher: RecalculateDocumentDepartmentsPublisher,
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
      documentTypeIds,
      storageFileId,
      dates,
    } = params;
    const createdByUserId = params.createdByUserId ?? null;
    const createdByCustomerAccountId =
      params.createdByCustomerAccountId ?? null;
    if (!createdByUserId === !createdByCustomerAccountId) {
      throw new Error('A document needs exactly one creator');
    }
    // A portal account is not a member: nothing that records a member
    // (document types) or a user (dates) applies to it.
    if (
      createdByCustomerAccountId &&
      (documentTypeIds?.length || dates?.length)
    ) {
      throw new Error(
        'Document types and dates need a member creator, not a portal account',
      );
    }

    // Validate storage file if provided
    let storageFile: StorageFile | null = null;
    if (storageFileId) {
      // Only a file uploaded to this organization: the id comes from the body
      storageFile = await this.storageFileModel.findOne({
        where: { id: storageFileId, organizationId },
        transaction,
      });

      if (!storageFile) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.fileNotFound',
        );
      }
    }

    // Validate folder if provided
    if (folderId) {
      const folder = await this.folderModel.findOne({
        where: { id: folderId, organizationId },
        transaction,
      });

      if (!folder) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.folderNotFound',
        );
      }
    }

    // Get member for document type assignment (portal accounts have none)
    let member: { id: string } | null = null;
    if (createdByUserId) {
      member = params.memberId
        ? { id: params.memberId }
        : await this.memberModel.findOne({
            where: { userId: createdByUserId, organizationId },
            transaction,
          });

      if (!member) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.memberNotFound',
        );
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
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.documents.invalidDepartments',
        );
      }
    }

    // Validate document types if provided
    if (documentTypeIds && documentTypeIds.length > 0) {
      const documentTypes = await this.documentTypeModel.findAll({
        where: { id: documentTypeIds, organizationId },
        transaction,
      });

      if (documentTypes.length !== documentTypeIds.length) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.documents.invalidDocumentTypes',
        );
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
        createdByCustomerAccountId,
      },
      { transaction },
    );

    await this.documentCreatedPublisher.execute(
      {
        documentId: document.id,
        organizationId,
        createdByUserId,
      },
      transaction,
    );

    // Emit event to recalculate resolved department IDs asynchronously
    await this.recalculateDocumentDepartmentsPublisher.execute(
      {
        documentId: document.id,
        organizationId,
      },
      transaction,
    );

    // Associate departments if provided
    if (departments.length > 0) {
      await document.$set('departments', departments, { transaction });
    }

    // Associate document types if provided
    if (documentTypeIds && documentTypeIds.length > 0) {
      for (const typeId of documentTypeIds) {
        await this.documentDocumentTypeModel.create(
          {
            documentId: document.id,
            documentTypeId: typeId,
            assignedAt: new Date(),
            assignedByMemberId: member!.id,
          },
          { transaction },
        );
      }
    }

    // Create first version if storage file provided
    let versionId: string | undefined;
    if (storageFile) {
      const version = await this.versionModel.create(
        {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: createdByUserId,
          uploadedByCustomerAccountId: createdByCustomerAccountId,
          uploadNotes: 'Versão inicial',
        },
        { transaction },
      );

      versionId = version.id;

      await this.documentVersionCreatedPublisher.execute(
        {
          documentVersionId: version.id,
          storageFileId: storageFile.id,
          organizationId,
          mimeType: storageFile.mimeType,
        },
        transaction,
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
          createdByUserId: createdByUserId!,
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

    return {
      id: document.id,
      organizationId: document.organizationId,
      folderId: document.folderId,
      name: document.name,
      description: document.description,
      createdByUserId: document.createdByUserId,
      createdByCustomerAccountId: document.createdByCustomerAccountId,
      departments: document.departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
      })),
      ...(versionId && { versionId }),
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
  }
}
