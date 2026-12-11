import { withFolderNameConflict } from './folder-name-conflict';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';

type Params = {
  folderId: string;
  organizationId: string;
  userId: string;
  name?: string;
  description?: string;
  departmentIds?: string[];
};

type Response = {
  id: string;
  organizationId: string;
  parentFolderId: string | null;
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
export class UpdateFolderUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(OrganizationDepartment)
    private readonly departmentModel: typeof OrganizationDepartment,
    private readonly checkFolderAccessUseCase: CheckFolderAccessUseCase,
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
      folderId,
      organizationId,
      userId,
      name,
      description,
      departmentIds,
    } = params;

    // Find existing folder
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

    // Check if user has access to this folder
    const accessCheck = await this.checkFolderAccessUseCase.execute(
      {
        folderId,
        userId,
        organizationId,
      },
      transaction,
    );

    if (!accessCheck.hasAccess) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.folders.noPermissionEdit',
      );
    }

    // Update basic fields
    if (name !== undefined) {
      folder.name = name;
    }
    if (description !== undefined) {
      folder.description = description;
    }

    await withFolderNameConflict(() => folder.save({ transaction }));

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
        await folder.$set('departments', departments, {
          transaction,
        });
      } else {
        // Remove all departments
        await folder.$set('departments', [], { transaction });
      }

      // Emit event to recalculate resolved department IDs after commit
      // Propagate to all children since changing folder departments affects them
      await this.recalculateFolderDepartmentsPublisher.execute(
        {
          folderId: folder.id,
          organizationId,
          propagateToChildren: true, // Propagate to entire subtree
        },
        transaction,
      );
    }

    // Load updated folder with departments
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

    return {
      id: folder.id,
      organizationId: folder.organizationId,
      parentFolderId: folder.parentFolderId,
      name: folder.name,
      description: folder.description,
      createdByUserId: folder.createdByUserId,
      departments: folder.departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
      })),
      createdAt: folder.createdAt,
      updatedAt: folder.updatedAt,
    };
  }
}
