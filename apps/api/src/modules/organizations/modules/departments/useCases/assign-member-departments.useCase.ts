import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import OrganizationMemberDepartment from '../../../../../database/models/organization-member-department.model';
import { Transaction } from 'sequelize';

type Params = {
  organizationId: string;
  memberId: string;
  departmentIds: string[];
};

type Response = {
  memberId: string;
  departmentIds: string[];
};

@Injectable()
export class AssignMemberDepartmentsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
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

    const { organizationId, memberId, departmentIds } = params;

    // Verificar se o membro existe e pertence à organização
    const member = await this.organizationMemberModel.findOne({
      where: {
        id: memberId,
        organizationId,
      },
      transaction,
    });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.memberNotInOrganization',
      );
    }

    const uniqueDepartmentIds = [...new Set(departmentIds)];

    // Verificar se todos os departamentos existem e pertencem à organização
    if (uniqueDepartmentIds.length > 0) {
      const departments = await this.organizationDepartmentModel.findAll({
        where: {
          id: uniqueDepartmentIds,
          organizationId,
        },
        transaction,
      });

      if (departments.length !== uniqueDepartmentIds.length) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.organizations.departments.someNotFound',
        );
      }
    }

    // Remover todas as associações existentes
    await this.organizationMemberDepartmentModel.destroy({
      where: {
        organizationMemberId: memberId,
      },
      transaction,
    });

    // Criar novas associações
    if (uniqueDepartmentIds.length > 0) {
      const associations = uniqueDepartmentIds.map((departmentId) => ({
        organizationMemberId: memberId,
        departmentId,
      }));

      await this.organizationMemberDepartmentModel.bulkCreate(associations, {
        transaction,
      });
    }

    return {
      memberId,
      departmentIds: uniqueDepartmentIds,
    };
  }
}
