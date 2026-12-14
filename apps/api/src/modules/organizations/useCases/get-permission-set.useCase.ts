import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, fn, col } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermission from '../../../database/models/organization-permission.model';
import OrganizationMember from '../../../database/models/organization-member.model';

type Params = {
  organizationId: string;
  permissionSetId: string;
};

type Response = {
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
};

@Injectable()
export class GetPermissionSetUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationPermissionSet)
    private readonly organizationPermissionSetModel: typeof OrganizationPermissionSet,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, permissionSetId } = params;

    const permissionSet = await this.organizationPermissionSetModel.findOne({
      where: {
        id: permissionSetId,
        organizationId,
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
      transaction,
    });

    if (!permissionSet) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.invitations.permissionSetNotFound',
      );
    }

    return {
      id: permissionSet.id,
      name: permissionSet.name,
      description: permissionSet.description,
      isActive: permissionSet.isActive,
      systemKey: permissionSet.systemKey ?? null,
      permissions: permissionSet.permissions.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        resource: p.resource,
        action: p.action,
      })),
      memberCount: parseInt((permissionSet as any).dataValues.memberCount) || 0,
    };
  }
}
