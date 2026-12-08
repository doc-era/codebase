import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/sequelize';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermission from '../../../database/models/organization-permission.model';

export const REQUIRED_ORG_PERMISSIONS_KEY = 'requiredOrgPermissions';

@Injectable()
export class OrganizationPermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_ORG_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();
    const userId = request.user?.id;
    const orgId = request.params?.orgId;

    if (!userId) {
      throw new ForbiddenException('Usuário não autenticado');
    }

    if (!orgId) {
      throw new ForbiddenException('Organization ID não fornecido');
    }

    // Find active membership
    const member = await this.organizationMemberModel.findOne({
      where: {
        userId,
        organizationId: orgId,
        isActive: true,
      },
      include: [
        {
          model: OrganizationPermissionSet,
          as: 'permissionSets',
          where: { isActive: true },
          required: false,
          include: [
            {
              model: OrganizationPermission,
              as: 'permissions',
              attributes: ['name'],
            },
          ],
        },
      ],
    });

    if (!member) {
      throw new NotFoundException(
        'Usuário não é membro desta organização ou membro inativo',
      );
    }

    // Expose the loaded membership to handlers (see @CurrentMember()) so
    // controllers don't have to query it again.
    request.member = member;

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    // Extract all permission names
    const userPermissions = new Set<string>();
    if (member.permissionSets) {
      member.permissionSets.forEach((permissionSet) => {
        if (permissionSet.permissions) {
          permissionSet.permissions.forEach((permission) => {
            userPermissions.add(permission.name);
          });
        }
      });
    }

    // Check if user has all required permissions
    const hasAllPermissions = requiredPermissions.every((permission) =>
      userPermissions.has(permission),
    );

    if (!hasAllPermissions) {
      throw new ForbiddenException('Permissão insuficiente para esta ação');
    }

    return true;
  }
}
