import {
  Injectable,
  CanActivate,
  ExecutionContext,
  HttpStatus,
} from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/sequelize';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermission from '../../../database/models/organization-permission.model';
import Subscription from '../../../database/models/subscription.model';
import { ALLOW_WHEN_READ_ONLY_KEY } from '../decorators/allow-when-read-only.decorator';
import {
  evaluateSubscriptionAccess,
  readOnlyCode,
} from '../modules/subscriptions/subscription-access';

export const REQUIRED_ORG_PERMISSIONS_KEY = 'requiredOrgPermissions';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Permission names granted by the member's active permission sets. Works on
 * the member this guard loads (and exposes through @CurrentMember()).
 */
export function getMemberPermissionNames(
  member: OrganizationMember,
): Set<string> {
  const names = new Set<string>();
  member.permissionSets?.forEach((permissionSet) => {
    permissionSet.permissions?.forEach((permission) => {
      names.add(permission.name);
    });
  });
  return names;
}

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
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.organizations.notAuthenticated',
      );
    }

    if (!orgId) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.organizations.orgIdMissing',
      );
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
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.notMember',
      );
    }

    // Expose the loaded membership to handlers (see @CurrentMember()) so
    // controllers don't have to query it again.
    request.member = member;

    await this.assertWritable(context, request.method, orgId);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const userPermissions = getMemberPermissionNames(member);

    // Check if user has all required permissions
    const hasAllPermissions = requiredPermissions.every((permission) =>
      userPermissions.has(permission),
    );

    if (!hasAllPermissions) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.organizations.insufficientPermission',
      );
    }

    return true;
  }

  /**
   * Read-only organizations (trial over, subscription canceled, past due or
   * paused): every org route goes through this guard, so every write is
   * refused here, before permissions, unless the route is marked
   * @AllowWhenReadOnly(). Reads (GET) are never blocked.
   *
   * Uses the Subscription model directly: this guard is instantiated in
   * every feature module, which don't all register Subscription.
   */
  private async assertWritable(
    context: ExecutionContext,
    method: string | undefined,
    orgId: string,
  ): Promise<void> {
    if (SAFE_METHODS.has((method ?? 'GET').toUpperCase())) return;

    const allowed = this.reflector.getAllAndOverride<string | undefined>(
      ALLOW_WHEN_READ_ONLY_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (allowed) return;

    const subscription = await Subscription.findOne({
      attributes: ['status', 'trialEndsAt', 'paymentProvider'],
      where: { organizationId: orgId },
    });
    // No subscription row: nothing to enforce (every registration creates one)
    if (!subscription) return;

    const access = evaluateSubscriptionAccess(subscription);
    if (!access.hasAccess) {
      throw new AppException(HttpStatus.FORBIDDEN, readOnlyCode(access.reason));
    }
  }
}
