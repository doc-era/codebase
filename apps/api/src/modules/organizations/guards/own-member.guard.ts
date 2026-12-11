import {
  CanActivate,
  ExecutionContext,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import OrganizationMember from '../../../database/models/organization-member.model';

/**
 * Only lets the member act on their own `:memberId` (e.g. their signature
 * images or biometric verification). Must come after
 * OrganizationPermissionsGuard, which loads the caller's membership into
 * `request.member`.
 */
@Injectable()
export class OwnMemberGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const member: OrganizationMember | undefined = request.member;

    if (!member) {
      throw new InternalServerErrorException(
        'OwnMemberGuard requires OrganizationPermissionsGuard before it',
      );
    }

    if (member.id !== request.params?.memberId) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.organizations.ownMemberOnly',
      );
    }

    return true;
  }
}
