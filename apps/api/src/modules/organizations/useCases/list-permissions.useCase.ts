import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationPermission from '../../../database/models/organization-permission.model';

type Params = {};

type Response = {
  permissions: Array<{
    id: string;
    name: string;
    description: string;
    resource: string;
    action: string;
  }>;
};

@Injectable()
export class ListPermissionsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationPermission)
    private readonly organizationPermissionModel: typeof OrganizationPermission,
  ) {}

  public async execute(_params: Params): Promise<Response> {
    const permissions = await this.organizationPermissionModel.findAll({
      order: [
        ['resource', 'ASC'],
        ['action', 'ASC'],
      ],
    });

    return {
      permissions: permissions.map((p) => ({
        id: p.id,
        name: p.name,
        description: p.description,
        resource: p.resource,
        action: p.action,
      })),
    };
  }
}
