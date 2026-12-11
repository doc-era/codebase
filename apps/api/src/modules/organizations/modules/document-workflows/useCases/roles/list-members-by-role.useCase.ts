import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';

type Params = {
  organizationId: string;
  roleId: string;
};

type Response = {
  role: {
    id: string;
    name: string;
    description: string | null;
  };
  members: Array<{
    id: string;
    userId: string;
    user: {
      id: string;
      firstName: string;
      lastName: string;
      email: string;
    };
    assignedAt: string;
  }>;
};

@Injectable()
export class ListMembersByRoleUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, roleId } = params;

    // Find role with members
    const role = await this.organizationRoleModel.findOne({
      where: {
        id: roleId,
        organizationId,
        isActive: true,
      },
      include: [
        {
          model: OrganizationMember,
          as: 'members',
          through: {
            attributes: ['assignedAt'],
          },
          where: {
            isActive: true,
          },
          required: false,
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'firstName', 'lastName', 'email'],
            },
          ],
        },
      ],
      transaction,
    });

    if (!role) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.roleNotFound',
      );
    }

    return {
      role: {
        id: role.id,
        name: role.name,
        description: role.description,
      },
      members: (role.members || []).map((member) => {
        const memberRole = member.get('OrganizationMemberRole') as any;
        return {
          id: member.id,
          userId: member.userId,
          user: {
            id: member.user.id,
            firstName: member.user.firstName,
            lastName: member.user.lastName,
            email: member.user.email,
          },
          assignedAt:
            memberRole?.assignedAt?.toISOString() || new Date().toISOString(),
        };
      }),
    };
  }
}
