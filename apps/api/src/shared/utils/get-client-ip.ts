import { Request } from 'express';

/**
 * Extracts the real client IP address from the request.
 *
 * When behind a load balancer (like AWS ALB), the client IP is in the X-Forwarded-For header.
 * This function handles that case and falls back to request.ip for local development.
 *
 * @param request - Express request object
 * @returns The client IP address or undefined
 */
export function getClientIp(request: Request): string | undefined {
  const xForwardedFor = request.headers['x-forwarded-for'];

  if (xForwardedFor) {
    // X-Forwarded-For can be a comma-separated list: "client, proxy1, proxy2"
    // The first IP is the original client
    const ips = Array.isArray(xForwardedFor) ? xForwardedFor[0] : xForwardedFor;
    return ips.split(',')[0].trim();
  }

  // Fallback to request.ip for local development
  return request.ip;
}
