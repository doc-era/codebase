import * as jwt from 'jsonwebtoken';

/**
 * Audience claims keep user and admin tokens apart: both are signed with the
 * same JWT_PRIVATE_KEY, so without them a user token would pass the admin
 * strategy (and the other way round).
 */
export const USER_TOKEN_AUDIENCE = 'user';
export const ADMIN_TOKEN_AUDIENCE = 'admin';
/** Client portal (customer accounts); sub=accountId, org, cust claims. */
export const PORTAL_TOKEN_AUDIENCE = 'portal';

export const JWT_ALGORITHM: jwt.Algorithm = 'HS256';
export const ACCESS_TOKEN_TTL = '24h';
/** Same lifetime as ACCESS_TOKEN_TTL, for the session cookie's Max-Age. */
export const ACCESS_TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Only used when NODE_ENV=test and no key is configured. */
const TEST_ONLY_SECRET = 'test-only-jwt-secret';

/**
 * Returns the signing secret, or throws when it is missing. There is no
 * hard-coded fallback outside tests: a missing key must stop the app instead
 * of letting it sign tokens with a public, guessable secret.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_PRIVATE_KEY;

  if (secret) {
    return secret;
  }

  if (process.env.NODE_ENV === 'test') {
    return TEST_ONLY_SECRET;
  }

  throw new Error(
    'JWT_PRIVATE_KEY is not set. Refusing to start without a JWT signing secret.',
  );
}

type AccessTokenPayload = {
  sub: string;
  email: string;
  [claim: string]: unknown;
};

export function signUserAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: JWT_ALGORITHM,
    expiresIn: ACCESS_TOKEN_TTL,
    audience: USER_TOKEN_AUDIENCE,
  });
}

export function signAdminAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: JWT_ALGORITHM,
    expiresIn: ACCESS_TOKEN_TTL,
    audience: ADMIN_TOKEN_AUDIENCE,
  });
}

/** Verifies a user access token; admin tokens (aud=admin) are rejected. */
export function verifyUserAccessToken(token: string): jwt.JwtPayload {
  return jwt.verify(token, getJwtSecret(), {
    algorithms: [JWT_ALGORITHM],
    audience: USER_TOKEN_AUDIENCE,
  }) as jwt.JwtPayload;
}

export function signPortalAccessToken(payload: {
  sub: string;
  org: string;
  cust: string;
}): string {
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: JWT_ALGORITHM,
    expiresIn: ACCESS_TOKEN_TTL,
    audience: PORTAL_TOKEN_AUDIENCE,
  });
}
