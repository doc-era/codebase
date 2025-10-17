import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { AdminPermission } from '../../../../../database/models/admin-permission.model';
import { Admin } from '../../../../../database/models/admin.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  id: string;
};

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
  admins: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
  }[];
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetPermissionSetUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(AdminPermissionSet)
    private readonly permissionSetModel: typeof AdminPermissionSet,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { id } = params;

    const permissionSet = await this.permissionSetModel.findByPk(id, {
      include: [
        {
          model: AdminPermission,
          as: 'permissions',
          through: { attributes: [] },
        },
        {
          model: Admin,
          as: 'admins',
          through: { attributes: [] },
          attributes: ['id', 'email', 'firstName', 'lastName', 'isActive'],
        },
      ],
    });

    if (!permissionSet) {
      throw new NotFoundException('Conjunto de permissões não encontrado');
    }

    return {
      id: permissionSet.id,
      name: permissionSet.name,
      description: permissionSet.description,
      isActive: permissionSet.isActive,
      permissions: permissionSet.permissions
        ? permissionSet.permissions.map((permission) => ({
            id: permission.id,
            name: permission.name,
            description: permission.description,
            resource: permission.resource,
            action: permission.action,
          }))
        : [],
      admins: permissionSet.admins
        ? permissionSet.admins.map((admin) => ({
            id: admin.id,
            email: admin.email,
            firstName: admin.firstName,
            lastName: admin.lastName,
            isActive: admin.isActive,
          }))
        : [],
      createdAt: permissionSet.createdAt,
      updatedAt: permissionSet.updatedAt,
    };
  }
}
