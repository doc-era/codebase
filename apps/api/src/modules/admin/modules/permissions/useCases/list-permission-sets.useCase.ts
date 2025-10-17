import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { AdminPermission } from '../../../../../database/models/admin-permission.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Response = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  permissions: {
    id: string;
    name: string;
    description: string;
    resource: string;
    action: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
}[];

@Injectable()
export class ListPermissionSetsUseCase implements IUseCase<void, Response> {
  constructor(
    @InjectModel(AdminPermissionSet)
    private readonly permissionSetModel: typeof AdminPermissionSet,
  ) {}

  public async execute(): Promise<Response> {
    const permissionSets = await this.permissionSetModel.findAll({
      include: [
        {
          model: AdminPermission,
          as: 'permissions',
          through: { attributes: [] },
        },
      ],
      order: [['name', 'ASC']],
    });

    return permissionSets.map((set) => ({
      id: set.id,
      name: set.name,
      description: set.description,
      isActive: set.isActive,
      permissions: set.permissions
        ? set.permissions.map((permission) => ({
            id: permission.id,
            name: permission.name,
            description: permission.description,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
      createdAt: set.createdAt,
      updatedAt: set.updatedAt,
    }));
  }
}
