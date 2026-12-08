/**
 * Value for Express' `trust proxy` setting, read from TRUST_PROXY.
 *
 * In AWS the API sits behind a single ALB hop, which appends the caller's
 * address to X-Forwarded-For. Trusting exactly one hop makes `req.ip` that
 * address, which is what the rate limiter keys on. Trusting more hops (or
 * `true`) would let a client pick its own IP by sending X-Forwarded-For.
 *
 * Accepts a hop count ("1"), "true"/"false", or an Express preset/CIDR list
 * ("loopback", "10.0.0.0/8"). Defaults to 1.
 */
export const parseTrustProxy = (
  raw: string | undefined,
): number | boolean | string => {
  const value = (raw ?? '').trim();

  if (!value) return 1;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^\d+$/.test(value)) return Number(value);

  return value;
};
