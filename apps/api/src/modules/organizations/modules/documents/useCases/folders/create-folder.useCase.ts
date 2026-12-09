import { withFolderNameConflict } from './folder-name-conflict';
import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';

type Params = {
  organizationId: string;
  name: string;
  description?: string;
  parentFolderId?: string;
  departmentIds?: string[];
  createdByUserId: string;
};

type Response = {
  id: string;
  organizationId: string;
  parentFolderId: string | null;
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
      createdByUserId,
    } = params;

    // Validate parent folder if provided
    if (parentFolderId) {
      const parentFolder = await this.folderModel.findOne({
        where: { id: parentFolderId, organizationId },
        transaction,
      });

      if (!parentFolder) {
        throw new NotFoundException('Pasta pai não encontrada');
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

    // Create folder
    const folder = await withFolderNameConflict(() =>
      this.folderModel.create(
        {
          organizationId,
          parentFolderId: parentFolderId || null,
          name,
          description: description || null,
          createdByUserId,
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
      departments: folder.departments.map((dept) => ({
        id: dept.id,
        name: dept.name,
      })),
      createdAt: folder.createdAt,
      updatedAt: folder.updatedAt,
    };
  }
}
