import { randomBytes } from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';
import { ACCESS_TOKEN_MAX_AGE_MS } from './jwt-config';

/**
 * Access tokens live in httpOnly cookies set by the API (not in the web app's
 * localStorage). User and admin sessions use separate cookies, so signing in
 * to the back office never replaces the user session (and the other way
 * round).
 */
export const AUTH_COOKIE = {
  user: 'de_at',
  admin: 'de_admin_at',
} as const;

export type SessionKind = keyof typeof AUTH_COOKIE;

/**
 * Double-submit CSRF token: readable by the web app (not httpOnly), which
 * echoes it in the X-CSRF-Token header. Shared by both sessions.
 */
export const CSRF_COOKIE = 'de_csrf';
export const CSRF_HEADER = 'x-csrf-token';

/**
 * Shared attributes. COOKIE_DOMAIN (e.g. hml.docera.kairala.com.br) lets the
 * web app on a sibling subdomain read the CSRF cookie; unset means a host-only
 * cookie, which is what local dev (localhost:3000 + localhost:3030) needs.
 */
function baseOptions(): CookieOptions {
  const domain = process.env.COOKIE_DOMAIN?.trim();
  return {
    secure: true,
    sameSite: 'lax',
    path: '/',
    ...(domain ? { domain } : {}),
  };
}

function readCookie(req: Request, name: string): string | null {
  const value = (req.cookies as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' && value ? value : null;
}

export function readAuthCookie(req: Request, kind: SessionKind): string | null {
  return readCookie(req, AUTH_COOKIE[kind]);
}

export function readCsrfCookie(req: Request): string | null {
  return readCookie(req, CSRF_COOKIE);
}

/** True when the request carries any session cookie (user or admin). */
export function hasAuthCookie(req: Request): boolean {
  return (Object.keys(AUTH_COOKIE) as SessionKind[]).some(
    (kind) => !!readAuthCookie(req, kind),
  );
}

/** passport-jwt extractor for the session cookie of the given kind. */
export const fromAuthCookie =
  (kind: SessionKind) =>
  (req: Request): string | null =>
    readAuthCookie(req, kind);

/**
 * Sets the access token cookie and a CSRF cookie. An existing CSRF token is
 * kept so the other session (user/admin) open in the same browser keeps
 * working.
 */
export function setAuthCookies(
  req: Request,
  res: Response,
  kind: SessionKind,
  accessToken: string,
): void {
  const options = { ...baseOptions(), maxAge: ACCESS_TOKEN_MAX_AGE_MS };

  res.cookie(AUTH_COOKIE[kind], accessToken, { ...options, httpOnly: true });
  res.cookie(
    CSRF_COOKIE,
    readCsrfCookie(req) ?? randomBytes(32).toString('hex'),
    { ...options, httpOnly: false },
  );
}

/**
 * Clears the session cookie of the given kind. The CSRF cookie is cleared
 * only when no other session remains in the request.
 */
export function clearAuthCookies(
  req: Request,
  res: Response,
  kind: SessionKind,
): void {
  const options = baseOptions();
  res.clearCookie(AUTH_COOKIE[kind], { ...options, httpOnly: true });

  const otherSessionOpen = (Object.keys(AUTH_COOKIE) as SessionKind[]).some(
    (other) => other !== kind && !!readAuthCookie(req, other),
  );
  if (!otherSessionOpen) {
    res.clearCookie(CSRF_COOKIE, { ...options, httpOnly: false });
  }
}

/**
 * Client portal session. Separate cookies from user/admin, and host-only (no
 * Domain attribute) even when COOKIE_DOMAIN is set: the portal is served from
 * its own host and must not share cookies with the app's subdomains.
 */
export const PORTAL_AUTH_COOKIE = 'de_portal_at';
export const PORTAL_CSRF_COOKIE = 'de_portal_csrf';

function portalOptions(): CookieOptions {
  return { secure: true, sameSite: 'lax', path: '/' };
}

export function readPortalAuthCookie(req: Request): string | null {
  return readCookie(req, PORTAL_AUTH_COOKIE);
}

export function readPortalCsrfCookie(req: Request): string | null {
  return readCookie(req, PORTAL_CSRF_COOKIE);
}

export function setPortalAuthCookies(
  req: Request,
  res: Response,
  accessToken: string,
): void {
  const options = { ...portalOptions(), maxAge: ACCESS_TOKEN_MAX_AGE_MS };

  res.cookie(PORTAL_AUTH_COOKIE, accessToken, { ...options, httpOnly: true });
  res.cookie(
    PORTAL_CSRF_COOKIE,
    readPortalCsrfCookie(req) ?? randomBytes(32).toString('hex'),
    { ...options, httpOnly: false },
  );
}

export function clearPortalAuthCookies(res: Response): void {
  const options = portalOptions();
  res.clearCookie(PORTAL_AUTH_COOKIE, { ...options, httpOnly: true });
  res.clearCookie(PORTAL_CSRF_COOKIE, { ...options, httpOnly: false });
}
