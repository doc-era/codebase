import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  departmentId: string;
  name?: string;
  description?: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class UpdateDepartmentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationDepartment)
    private readonly organizationDepartmentModel: typeof OrganizationDepartment,
    private readonly sequelize: Sequelize,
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

    const { organizationId, departmentId, name, description } = params;

    const department = await this.organizationDepartmentModel.findOne({
      where: {
        id: departmentId,
        organizationId,
      },
      transaction,
    });

    if (!department) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.departments.notFound',
      );
    }

    // Se o nome está sendo alterado, verificar se já existe outro departamento com esse nome
    if (name && name !== department.name) {
      const existingDepartment = await this.organizationDepartmentModel.findOne(
        {
          where: {
            organizationId,
            name,
            id: {
              [Op.ne]: departmentId,
            },
          },
          transaction,
        },
      );

      if (existingDepartment) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'errors.organizations.departments.nameExists',
        );
      }

      department.name = name;
    }

    if (description !== undefined) {
      department.description = description || null;
    }

    await department.save({ transaction });

    return {
      id: department.id,
      organizationId: department.organizationId,
      name: department.name,
      description: department.description,
      createdAt: department.createdAt,
      updatedAt: department.updatedAt,
    };
  }
}
