import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import OrganizationMemberDepartment from '../../../../../database/models/organization-member-department.model';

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

  public async execute(params: Params): Promise<Response> {
    const { organizationId, memberId, departmentIds } = params;

    // Verificar se o membro existe e pertence à organização
    const member = await this.organizationMemberModel.findOne({
      where: {
        id: memberId,
        organizationId,
      },
    });

    if (!member) {
      throw new NotFoundException('Membro não encontrado nesta organização');
    }

    // Verificar se todos os departamentos existem e pertencem à organização
    if (departmentIds.length > 0) {
      const departments = await this.organizationDepartmentModel.findAll({
        where: {
          id: departmentIds,
          organizationId,
        },
      });

      if (departments.length !== departmentIds.length) {
        throw new BadRequestException(
          'Um ou mais departamentos não foram encontrados nesta organização',
        );
      }
    }

    await this.sequelize.transaction(async (transaction) => {
      // Remover todas as associações existentes
      await this.organizationMemberDepartmentModel.destroy({
        where: {
          organizationMemberId: memberId,
        },
        transaction,
      });

      // Criar novas associações
      if (departmentIds.length > 0) {
        const associations = departmentIds.map((departmentId) => ({
          organizationMemberId: memberId,
          departmentId,
        }));

        await this.organizationMemberDepartmentModel.bulkCreate(associations, {
          transaction,
        });
      }
    });

    return {
      memberId,
      departmentIds,
    };
  }
}






