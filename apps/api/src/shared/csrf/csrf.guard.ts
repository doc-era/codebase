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

    // The portal session has its own CSRF cookie; the user's de_csrf must not
    // satisfy a portal request (and the other way round). When a browser sends
    // both sessions (same API host), a valid pair for either one is enough:
    // each cookie only authenticates its own strategy.
    const portalSession = !!readPortalAuthCookie(req);
    const appSession = hasAuthCookie(req);
    if (!portalSession && !appSession) return true;

    const header = req.headers[CSRF_HEADER];
    const pairs: (string | null)[] = [];
    if (portalSession) pairs.push(readPortalCsrfCookie(req));
    if (appSession) pairs.push(readCsrfCookie(req));

    const valid =
      typeof header === 'string' &&
      !!header &&
      pairs.some((cookie) => !!cookie && safeEqual(cookie, header));
    if (!valid) {
      throw new ForbiddenException(
        'Token CSRF ausente ou inválido. Recarregue a página e tente novamente.',
      );
    }
    return true;
  }
}
