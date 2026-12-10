import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { timingSafeEqual } from 'crypto';

export const PORTAL_CLIENT_IP_HEADER = 'x-portal-client-ip';
export const PORTAL_PROXY_SECRET_HEADER = 'x-portal-proxy-secret';

type TrackerRequest = {
  ip?: string;
  ips?: string[];
  headers?: Record<string, string | string[] | undefined>;
};

const headerValue = (req: TrackerRequest, name: string): string | undefined => {
  const value = req.headers?.[name];
  return Array.isArray(value) ? value[0] : value;
};

const sameSecret = (given: string, expected: string): boolean => {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * Client address a rate limit keys on. The client portal reaches the API
 * through its own server (Vercel), so `req.ip` is that server's address for
 * every portal user. The portal proxy sends the browser's address in
 * X-Portal-Client-IP together with X-Portal-Proxy-Secret; the header is used
 * only when the secret matches PORTAL_PROXY_SECRET. Without the env var, or
 * with a missing/wrong secret, the headers are ignored and `req.ip` is used.
 */
export function resolveThrottleTracker(req: TrackerRequest): string {
  const fallback = (req.ips?.length ? req.ips[0] : req.ip) ?? '';
  const expected = process.env.PORTAL_PROXY_SECRET;
  if (!expected) return fallback;

  const secret = headerValue(req, PORTAL_PROXY_SECRET_HEADER);
  const clientIp = headerValue(req, PORTAL_CLIENT_IP_HEADER)?.trim();
  if (!secret || !clientIp || !sameSecret(secret, expected)) return fallback;
  return clientIp;
}

/**
 * Global rate limit for HTTP requests only. @golevelup/nestjs-rabbitmq runs
 * global guards on message handlers too, where the stock ThrottlerGuard
 * crashes (it sets rate-limit headers on a response that does not exist).
 */
@Injectable()
export class HttpThrottlerGuard extends ThrottlerGuard {
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    return super.shouldSkip(context);
  }

  protected async getTracker(req: Record<string, any>): Promise<string> {
    return resolveThrottleTracker(req as TrackerRequest);
  }
}
