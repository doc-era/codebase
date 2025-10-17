import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Admin } from '../../../../../database/models/admin.model';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { AdminPermission } from '../../../../../database/models/admin-permission.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  id: string;
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  permissionSets: {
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
  }[];
};

@Injectable()
export class GetAdminUseCase implements IUseCase<Params, Response> {
  constructor(@InjectModel(Admin) private readonly adminModel: typeof Admin) {}

  public async execute(params: Params): Promise<Response> {
    const { id } = params;

    const admin = await this.adminModel.findByPk(id, {
      include: [
        {
          model: AdminPermissionSet,
          as: 'permissionSets',
          through: { attributes: [] },
          include: [
            {
              model: AdminPermission,
              as: 'permissions',
              through: { attributes: [] },
              attributes: ['id', 'name', 'description', 'resource', 'action'],
            },
          ],
        },
      ],
    });

    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    return {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      isActive: admin.isActive,
      lastLoginAt: admin.lastLoginAt,
      createdAt: admin.createdAt,
      updatedAt: admin.updatedAt,
      permissionSets: admin.permissionSets
        ? admin.permissionSets.map((ps) => ({
            id: ps.id,
            name: ps.name,
            description: ps.description,
            isActive: ps.isActive,
            permissions: ps.permissions
              ? ps.permissions.map((p) => ({
                  id: p.id,
                  name: p.name,
                  description: p.description,
                  resource: p.resource,
                  action: p.action,
                }))
              : [],
          }))
        : [],
    };
  }
}
