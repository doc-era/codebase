import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';

type Params = {
  organizationId: string;
};

type Response = {
  departmentIds: string[];
};

@Injectable()
export class InitializeOrganizationDepartmentsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(OrganizationDepartment)
    private readonly organizationDepartmentModel: typeof OrganizationDepartment,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId } = params;

    const defaultDepartments = [
      { name: 'RH', description: null },
      { name: 'Financeiro', description: null },
      { name: 'Contabilidade', description: null },
      { name: 'Diretores', description: null },
    ];

    const createdDepartments =
      await this.organizationDepartmentModel.bulkCreate(
        defaultDepartments.map((dept) => ({
          organizationId,
          name: dept.name,
          description: dept.description,
        })),
        { transaction },
      );

    return {
      departmentIds: createdDepartments.map((dept) => dept.id),
    };
  }
}






