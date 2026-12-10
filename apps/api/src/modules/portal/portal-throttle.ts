import type { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import { readPortalAuthCookie } from '../../shared/auth/auth-cookies';
import {
  getJwtSecret,
  JWT_ALGORITHM,
  PORTAL_TOKEN_AUDIENCE,
} from '../../shared/auth/jwt-config';
import { resolveThrottleTracker } from '../../shared/throttle/http-throttler.guard';

const MINUTE = 60_000;

/**
 * Rate-limit key for portal routes that should be limited per client rather
 * than per address: the portal account of a valid session cookie. The global
 * throttler runs before PortalAuthGuard, so the cookie is verified here; with
 * no valid session it falls back to the client address (those requests are
 * refused by the guard anyway).
 */
export function portalSessionTracker(req: Record<string, any>): string {
  const token = readPortalAuthCookie(req as Request);
  if (token) {
    try {
      const payload = jwt.verify(token, getJwtSecret(), {
        algorithms: [JWT_ALGORITHM],
        audience: PORTAL_TOKEN_AUDIENCE,
      }) as jwt.JwtPayload;
      if (typeof payload.sub === 'string' && payload.sub) {
        return `portal-account:${payload.sub}`;
      }
    } catch {
      // Invalid or expired: keyed by address below
    }
  }
  return resolveThrottleTracker(req);
}

/** Presigned upload URLs: 60 per minute per portal session. */
export const PORTAL_UPLOAD_URL_THROTTLE = {
  default: { limit: 60, ttl: MINUTE, getTracker: portalSessionTracker },
};

/**
 * Signing and starting a biometric verification: 10 per minute per portal
 * session (each start creates a verification record; each sign attempt
 * checks the CPF).
 */
export const PORTAL_SIGNING_THROTTLE = {
  default: { limit: 10, ttl: MINUTE, getTracker: portalSessionTracker },
};
