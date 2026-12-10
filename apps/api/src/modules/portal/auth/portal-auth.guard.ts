import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { PortalSession } from './portal-jwt.strategy';

/**
 * Authenticates the portal session cookie. When a middleware resolved the
 * portal's organization from the address (req.portalOrganizationId), the
 * session must belong to that same organization.
 */
@Injectable()
export class PortalAuthGuard extends AuthGuard('portal-jwt') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const ok = (await super.canActivate(context)) as boolean;
    if (!ok) return false;

    const req = context.switchToHttp().getRequest<{
      user?: PortalSession;
      portalOrganizationId?: string;
    }>();
    if (
      req.portalOrganizationId &&
      req.user?.organizationId !== req.portalOrganizationId
    ) {
      throw new UnauthorizedException('Sessão inválida. Faça login novamente.');
    }
    return true;
  }
}
