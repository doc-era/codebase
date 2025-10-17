import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Admin } from '../../../../../database/models/admin.model';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { AdminPermission } from '../../../../../database/models/admin-permission.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  adminId: string;
};

type Response = {
  permissions: string[];
};

@Injectable()
export class GetAdminPermissionsUseCase implements IUseCase<Params, Response> {
  constructor(@InjectModel(Admin) private readonly adminModel: typeof Admin) {}

  public async execute(params: Params): Promise<Response> {
    const { adminId } = params;

    // Find admin with permission sets and permissions
    const admin = await this.adminModel.findByPk(adminId, {
      include: [
        {
          model: AdminPermissionSet,
          as: 'permissionSets',
          where: { isActive: true },
          required: false,
          include: [
            {
              model: AdminPermission,
              as: 'permissions',
              attributes: ['name'],
            },
          ],
        },
      ],
    });

    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    // Extract all unique permission names
    const permissionNames = new Set<string>();

    if (admin.permissionSets) {
      admin.permissionSets.forEach((permissionSet) => {
        if (permissionSet.permissions) {
          permissionSet.permissions.forEach((permission) => {
            permissionNames.add(permission.name);
          });
        }
      });
    }

    return {
      permissions: Array.from(permissionNames).sort(),
    };
  }
}
