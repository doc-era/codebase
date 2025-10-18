import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import OrganizationMemberDepartment from '../../../../../database/models/organization-member-department.model';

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

  public async execute(params: Params): Promise<Response> {
    const { organizationId, departmentId } = params;

    const department = await this.organizationDepartmentModel.findOne({
      where: {
        id: departmentId,
        organizationId,
      },
    });

    if (!department) {
      throw new NotFoundException('Departamento não encontrado');
    }

    await this.sequelize.transaction(async (transaction) => {
      // Remover todas as associações de membros com este departamento
      await this.organizationMemberDepartmentModel.destroy({
        where: {
          departmentId,
        },
        transaction,
      });

      // Remover o departamento
      await department.destroy({ transaction });
    });

    return {
      success: true,
    };
  }
}






