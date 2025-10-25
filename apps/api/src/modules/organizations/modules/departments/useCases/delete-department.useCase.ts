import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import OrganizationMemberDepartment from '../../../../../database/models/organization-member-department.model';
import { Transaction } from 'sequelize';

type Params = {
  organizationId: string;
  departmentId: string;
};

type Response = {
  success: boolean;
};

@Injectable()
export class DeleteDepartmentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationDepartment)
    private readonly organizationDepartmentModel: typeof OrganizationDepartment,
    @InjectModel(OrganizationMemberDepartment)
    private readonly organizationMemberDepartmentModel: typeof OrganizationMemberDepartment,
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
    const { organizationId, departmentId } = params;

    const department = await this.organizationDepartmentModel.findOne({
      where: {
        id: departmentId,
        organizationId,
      },
      transaction,
    });

    if (!department) {
      throw new NotFoundException('Departamento não encontrado');
    }

    // Remover todas as associações de membros com este departamento
    await this.organizationMemberDepartmentModel.destroy({
      where: {
        departmentId,
      },
      transaction,
    });

    await department.destroy({ transaction });

    return {
      success: true,
    };
  }
}
