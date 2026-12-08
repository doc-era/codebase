import { Request } from 'express';

/**
 * The client IP address of a request, as recorded in audit logs and
 * signature evidence.
 *
 * Uses `request.ip`, which Express derives from X-Forwarded-For according to
 * the app's `trust proxy` setting (see main.ts / shared/http/trust-proxy.ts):
 * behind the ALB it is the address the ALB appended, not whatever the client
 * put at the start of the header. Never read X-Forwarded-For directly — its
 * left-most entries are client-controlled.
 *
 * IPv4 clients reaching a dual-stack socket show up as IPv4-mapped IPv6
 * (`::ffff:203.0.113.7`); those are returned as plain IPv4.
 *
 * @param request - Express request object
 * @returns The client IP address or undefined
 */
export function getClientIp(request: Request): string | undefined {
  const ip = request.ip || request.socket?.remoteAddress || undefined;
  return ip ? unmapIpv4(ip) : undefined;
}

const IPV4_MAPPED = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;

/** `::ffff:203.0.113.7` → `203.0.113.7`; anything else is returned unchanged. */
export function unmapIpv4(ip: string): string {
  return IPV4_MAPPED.exec(ip)?.[1] ?? ip;
}
