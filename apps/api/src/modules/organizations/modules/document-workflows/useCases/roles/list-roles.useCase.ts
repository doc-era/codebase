import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationRole from '../../../../../../database/models/organization-role.model';

type Params = {
  organizationId: string;
  includeInactive?: boolean;
};

type Response = {
  roles: Array<{
    id: string;
    name: string;
    description: string | null;
    isSystemRole: boolean;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
};

@Injectable()
export class ListRolesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, includeInactive = false } = params;

    const where: any = {
      organizationId,
    };

    if (!includeInactive) {
      where.isActive = true;
    }

    const roles = await this.organizationRoleModel.findAll({
      where,
      order: [
        ['isSystemRole', 'DESC'], // System roles first
        ['name', 'ASC'],
      ],
      transaction,
    });

    return {
      roles: roles.map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description,
        isSystemRole: role.isSystemRole,
        isActive: role.isActive,
        createdAt: role.createdAt.toISOString(),
        updatedAt: role.updatedAt.toISOString(),
      })),
    };
  }
}
