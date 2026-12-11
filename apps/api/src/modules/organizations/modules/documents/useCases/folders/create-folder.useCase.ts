import { withFolderNameConflict } from './folder-name-conflict';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';
import {
  FolderCreator,
  folderCreatorColumns,
} from '../../../customers/services/folder-creator';

type Params = {
  organizationId: string;
  name: string;
  description?: string;
  parentFolderId?: string;
  departmentIds?: string[];
  /** A member's user, or a client's portal account. */
  creator: FolderCreator;
};

type Response = {
  id: string;
  organizationId: string;
  parentFolderId: string | null;
  name: string;
  description: string | null;
  createdByUserId: string | null;
  createdByCustomerAccountId: string | null;
  departments: Array<{
    id: string;
    name: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateFolderUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(OrganizationDepartment)
    private readonly departmentModel: typeof OrganizationDepartment,
    private readonly sequelize: Sequelize,
    private readonly recalculateFolderDepartmentsPublisher: RecalculateFolderDepartmentsPublisher,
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
      parentFolderId,
      departmentIds,
      creator,
    } = params;
    const creatorColumns = folderCreatorColumns(creator);

    // Validate parent folder if provided
    if (parentFolderId) {
      const parentFolder = await this.folderModel.findOne({
        where: { id: parentFolderId, organizationId },
        transaction,
      });

      if (!parentFolder) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.folders.parentNotFound',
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

    // Create folder
    const folder = await withFolderNameConflict(() =>
      this.folderModel.create(
        {
          organizationId,
          parentFolderId: parentFolderId || null,
          name,
          description: description || null,
          ...creatorColumns,
        },
        { transaction },
      ),
    );

    // Associate departments if provided
    if (departments.length > 0) {
      await folder.$set('departments', departments, { transaction });
    }

    // Load departments for response
    await folder.reload({
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    // Emit event to recalculate resolved department IDs asynchronously after commit
    await this.recalculateFolderDepartmentsPublisher.execute(
      {
        folderId: folder.id,
        organizationId,
        propagateToChildren: true, // Propagate to all children
      },
      transaction,
    );

    return {
      id: folder.id,
      organizationId: folder.organizationId,
      parentFolderId: folder.parentFolderId,
      name: folder.name,
      description: folder.description,
      createdByUserId: folder.createdByUserId,
      createdByCustomerAccountId: folder.createdByCustomerAccountId,
      departments: folder.departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
      })),
      createdAt: folder.createdAt,
      updatedAt: folder.updatedAt,
    };
  }
}
