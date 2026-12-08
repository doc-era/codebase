import {
  createParamDecorator,
  ExecutionContext,
  InternalServerErrorException,
} from '@nestjs/common';
import OrganizationMember from '../../../database/models/organization-member.model';

/**
 * Injects the active organization membership of the authenticated user for
 * the `:orgId` route param. The member is loaded and attached to the request
 * by `OrganizationPermissionsGuard`, so this decorator only works on routes
 * protected by that guard.
 */
export const CurrentMember = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OrganizationMember => {
    const request = ctx.switchToHttp().getRequest();
    const member: OrganizationMember | undefined = request.member;

    if (!member) {
      throw new InternalServerErrorException(
        '@CurrentMember() requires OrganizationPermissionsGuard on the route',
      );
    }

    return member;
  },
);
