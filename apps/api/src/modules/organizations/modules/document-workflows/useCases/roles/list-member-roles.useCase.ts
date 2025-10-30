import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationRole from '../../../../../../database/models/organization-role.model';

type Params = {
  organizationId: string;
  memberId: string;
};

type Response = {
  roles: Array<{
    id: string;
    name: string;
    description: string | null;
    isSystemRole: boolean;
    assignedAt: string;
  }>;
};

@Injectable()
export class ListMemberRolesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, memberId } = params;

    // Find member with roles
    const member = await this.organizationMemberModel.findOne({
      where: {
        id: memberId,
        organizationId,
        isActive: true,
      },
      include: [
        {
          model: OrganizationRole,
          as: 'roles',
          through: {
            attributes: ['assignedAt'],
          },
          where: {
            isActive: true,
          },
          required: false,
        },
      ],
      transaction,
    });

    if (!member) {
      throw new NotFoundException('Membro não encontrado');
    }

    return {
      roles: (member.roles || []).map((role) => {
        const memberRole = role.get('OrganizationMemberRole') as any;
        return {
          id: role.id,
          name: role.name,
          description: role.description,
          isSystemRole: role.isSystemRole,
          assignedAt:
            memberRole?.assignedAt?.toISOString() || new Date().toISOString(),
        };
      }),
    };
  }
}
