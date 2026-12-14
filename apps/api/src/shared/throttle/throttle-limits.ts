import { ThrottlerModuleOptions } from '@nestjs/throttler';

const MINUTE = 60_000;

const positiveInt = (raw: string | undefined, fallback: number): number => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

/**
 * Default limit applied to every route by the global ThrottlerGuard, per
 * client IP. Generous on purpose: it is a backstop against floods, not a
 * per-feature quota. Override with THROTTLE_TTL_MS / THROTTLE_LIMIT.
 */
export const buildThrottlerOptions = (): ThrottlerModuleOptions => [
  {
    name: 'default',
    ttl: positiveInt(process.env.THROTTLE_TTL_MS, MINUTE),
    limit: positiveInt(process.env.THROTTLE_LIMIT, 300),
  },
];

/**
 * Stricter per-route limits for credential and code checks. Use with
 * `@Throttle(LOGIN_THROTTLE)` etc. They override the `default` throttler.
 */
export const LOGIN_THROTTLE = { default: { limit: 5, ttl: MINUTE } };
export const FORGOT_PASSWORD_THROTTLE = {
  default: { limit: 5, ttl: 15 * MINUTE },
};
export const RESEND_VERIFICATION_THROTTLE = {
  default: { limit: 5, ttl: 15 * MINUTE },
};
export const VERIFY_CODE_THROTTLE = { default: { limit: 5, ttl: MINUTE } };
export const BIOMETRIC_GENERATE_THROTTLE = {
  default: { limit: 10, ttl: MINUTE },
};
