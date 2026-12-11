import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { RecalculateDocumentDepartmentsPublisher } from '../../events/recalculate-document-departments.publisher';

type Params = {
  documentId: string;
  organizationId: string;
  userId: string;
  name?: string;
  description?: string;
  departmentIds?: string[];
};

type Response = {
  id: string;
  organizationId: string;
  folderId: string | null;
  name: string;
  description: string | null;
  /** Null when a client created it through the portal. */
  createdByUserId: string | null;
  departments: Array<{
    id: string;
    name: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class UpdateDocumentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(OrganizationDepartment)
    private readonly departmentModel: typeof OrganizationDepartment,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
    private readonly sequelize: Sequelize,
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
      documentId,
      organizationId,
      userId,
      name,
      description,
      departmentIds,
    } = params;

    // Find existing document with its departments
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Check if user has access to this document
    const accessCheck = await this.checkDocumentAccessUseCase.execute(
      {
        documentId,
        userId,
        organizationId,
      },
      transaction,
    );

    if (!accessCheck.hasAccess) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.documents.noPermissionEdit',
      );
    }

    // Update basic fields
    if (name !== undefined) {
      document.name = name;
    }
    if (description !== undefined) {
      document.description = description;
    }

    await document.save({ transaction });

    // Update departments if provided
    if (departmentIds !== undefined) {
      if (departmentIds.length > 0) {
        // Validate all departments exist
        const departments = await this.departmentModel.findAll({
          where: { id: departmentIds, organizationId },
          transaction,
        });

        if (departments.length !== departmentIds.length) {
          throw new AppException(
            HttpStatus.BAD_REQUEST,
            'errors.documents.invalidDepartments',
          );
        }

        // Replace departments
        await document.$set('departments', departments, {
          transaction,
        });
      } else {
        // Remove all departments
        await document.$set('departments', [], { transaction });
      }

      // Emit event to recalculate resolved department IDs after commit
      await this.recalculateDocumentDepartmentsPublisher.execute(
        {
          documentId: document.id,
          organizationId,
        },
        transaction,
      );
    }

    // Load updated document with departments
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
      departments: document.departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
      })),
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
  }
}
