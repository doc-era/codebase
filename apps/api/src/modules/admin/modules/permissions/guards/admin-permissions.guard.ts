import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/sequelize';
import { Admin } from '../../../../../database/models/admin.model';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { AdminPermission } from '../../../../../database/models/admin-permission.model';

export const REQUIRED_PERMISSIONS_KEY = 'requiredPermissions';

@Injectable()
export class AdminPermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectModel(Admin) private readonly adminModel: typeof Admin,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const adminId = request.user?.id;

    if (!adminId) {
      throw new ForbiddenException('Administrador não autenticado');
    }

    // Load admin with permission sets and permissions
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
      throw new ForbiddenException('Administrador não encontrado');
    }

    // Extract all permission names
    const adminPermissions = new Set<string>();
    if (admin.permissionSets) {
      admin.permissionSets.forEach((permissionSet) => {
        if (permissionSet.permissions) {
          permissionSet.permissions.forEach((permission) => {
            adminPermissions.add(permission.name);
          });
        }
      });
    }

    // Check if admin has all required permissions
    const hasAllPermissions = requiredPermissions.every((permission) =>
      adminPermissions.has(permission),
    );

    if (!hasAllPermissions) {
      throw new ForbiddenException('Permissão insuficiente para esta ação');
    }

    return true;
  }
}
