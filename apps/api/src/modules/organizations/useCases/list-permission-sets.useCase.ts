import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermission from '../../../database/models/organization-permission.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import { fn, col } from 'sequelize';

type Params = {
  organizationId: string;
};

type Response = {
  permissionSets: Array<{
    id: string;
    name: string;
    description: string;
    isActive: boolean;
    /** Default set it was created as; null = custom. Not unique per org. */
    systemKey: string | null;
    permissions: Array<{
      id: string;
      name: string;
      description: string;
      resource: string;
      action: string;
    }>;
    memberCount: number;
  }>;
};

@Injectable()
export class ListPermissionSetsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationPermissionSet)
    private readonly organizationPermissionSetModel: typeof OrganizationPermissionSet,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId } = params;

    const permissionSets = await this.organizationPermissionSetModel.findAll({
      where: {
        organizationId,
        isActive: true,
      },
      attributes: {
        include: [
          [fn('COUNT', fn('DISTINCT', col('members.id'))), 'memberCount'],
        ],
      },
      include: [
        {
          model: OrganizationPermission,
          through: { attributes: [] },
          required: false,
        },
        {
          model: OrganizationMember,
          as: 'members',
          attributes: [],
          through: { attributes: [] },
          required: false,
        },
      ],
      group: ['OrganizationPermissionSet.id', 'permissions.id'],
      order: [['createdAt', 'ASC']],
    });

    const formattedSets = permissionSets.map((set) => ({
      id: set.id,
      name: set.name,
      description: set.description,
      isActive: set.isActive,
      systemKey: set.systemKey ?? null,
      permissions: set.permissions.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        resource: p.resource,
        action: p.action,
      })),
      memberCount: parseInt((set as any).dataValues.memberCount) || 0,
    }));

    return {
      permissionSets: formattedSets,
    };
  }
}
