import { timingSafeEqual } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  CSRF_HEADER,
  hasAuthCookie,
  readCsrfCookie,
  readPortalAuthCookie,
  readPortalCsrfCookie,
} from '../auth/auth-cookies';

export const SKIP_CSRF_KEY = 'skipCsrf';

/** Opts a route out of the CSRF check (login/logout, webhooks, cron). */
export const SkipCsrf = () => SetMetadata(SKIP_CSRF_KEY, true);

export const PORTAL_ROUTE_KEY = 'portalRoute';

/** Marks a controller/handler as a client-portal route (de_portal_csrf). */
export const PortalRoute = () => SetMetadata(PORTAL_ROUTE_KEY, true);

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Double-submit CSRF check for cookie-authenticated, state-changing requests:
 * the X-CSRF-Token header must match the de_csrf cookie. SameSite=Lax already
 * blocks cross-site POSTs, but sibling subdomains are same-site, so this
 * covers them too.
 *
 * Skipped when the request is not authenticated by a session cookie: bearer
 * token callers (scripts, external integrations), public signing-link routes,
 * the Stripe webhook and the cron Lambda never send one.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  private isPortalRoute(context: ExecutionContext, req: Request): boolean {
    if (
      this.reflector.getAllAndOverride<boolean>(PORTAL_ROUTE_KEY, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }
    // Fallback by path so a portal controller that forgets @PortalRoute()
    // still gets the portal check. ROUTE_PREFIX (global prefix) is stripped.
    let path = (req.originalUrl ?? req.url ?? '').split('?')[0];
    const prefix = process.env.ROUTE_PREFIX?.replace(/^\/+|\/+$/g, '');
    if (prefix && path.startsWith(`/${prefix}/`)) {
      path = path.slice(prefix.length + 1);
    }
    return path === '/portal' || path.startsWith('/portal/');
  }

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;

    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) return true;

    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) return true;

    // Bearer requests are authenticated by the header, not by the cookie
    // (the JWT strategies read the header first). Browsers can only send it
    // cross-origin after a CORS preflight, which the allow-list rejects.
    if (/^Bearer\s+\S/i.test(req.headers.authorization ?? '')) return true;

    // The pair is chosen by route, not by which cookies happen to be present:
    // portal routes only accept de_portal_csrf, every other route only the
    // user/admin de_csrf. The domain-wide de_csrf is readable by sibling
    // subdomains and must never satisfy a portal request (and vice versa).
    const portalRoute = this.isPortalRoute(context, req);
    const sessionOpen = portalRoute
      ? !!readPortalAuthCookie(req)
      : hasAuthCookie(req);
    if (!sessionOpen) return true;

    const cookie = portalRoute
      ? readPortalCsrfCookie(req)
      : readCsrfCookie(req);
    const header = req.headers[CSRF_HEADER];
    if (
      !cookie ||
      typeof header !== 'string' ||
      !header ||
      !safeEqual(cookie, header)
    ) {
      throw new ForbiddenException(
        'Token CSRF ausente ou inválido. Recarregue a página e tente novamente.',
      );
    }
    return true;
  }
}
