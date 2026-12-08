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
 * @param request - Express request object
 * @returns The client IP address or undefined
 */
export function getClientIp(request: Request): string | undefined {
  return request.ip || request.socket?.remoteAddress || undefined;
}
