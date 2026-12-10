import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { PortalSession } from './portal-jwt.strategy';

/**
 * Authenticates the portal session cookie. The session must belong to the
 * organization the middleware resolved from the address
 * (req.portalOrganizationId); without one the request is refused.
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
    // Fail closed: a portal route without a resolved organization is refused
    if (
      !req.portalOrganizationId ||
      req.user?.organizationId !== req.portalOrganizationId
    ) {
      throw new UnauthorizedException('Sessão inválida. Faça login novamente.');
    }
    return true;
  }
}
