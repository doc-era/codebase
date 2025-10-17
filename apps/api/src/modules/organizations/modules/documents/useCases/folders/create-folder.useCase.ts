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
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const {
      organizationId,
      name,
      description,
      parentFolderId,
      departmentIds,
      createdByUserId,
    } = params;

    const shouldCommit = !transaction;
    const trans = transaction || (await this.sequelize.transaction());

    try {
      // Validate parent folder if provided
      if (parentFolderId) {
        const parentFolder = await this.folderModel.findOne({
          where: { id: parentFolderId, organizationId },
          transaction: trans,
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
          transaction: trans,
        });

        if (departments.length !== departmentIds.length) {
          throw new BadRequestException('Um ou mais departamentos inválidos');
        }
      }

      // Create folder
      const folder = await this.folderModel.create(
        {
          organizationId,
          parentFolderId: parentFolderId || null,
          name,
          description: description || null,
          createdByUserId,
        },
        { transaction: trans },
      );

      // Associate departments if provided
      if (departments.length > 0) {
        await folder.$set('departments', departments, { transaction: trans });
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
        transaction: trans,
      });

      if (shouldCommit) {
        await trans.commit();
      }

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
    } catch (error) {
      if (shouldCommit) {
        await trans.rollback();
      }
      throw error;
    }
  }
}
