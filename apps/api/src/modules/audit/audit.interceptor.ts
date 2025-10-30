import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';
import { isRabbitContext } from '@golevelup/nestjs-rabbitmq';
import { AuditService } from './audit.service';
import { GeolocationService } from './services/geolocation.service';

/**
 * Audit Interceptor
 *
 * This interceptor captures HTTP requests and RabbitMQ events for audit logging.
 * It extracts context information (user, organization, IP, user-agent) and creates audit logs.
 *
 * Note: This interceptor is designed to be non-blocking. If audit logging fails,
 * the main request/event processing continues.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly auditService: AuditService,
    private readonly geolocationService: GeolocationService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    // Skip RabbitMQ context for now - audit logs for events will be handled
    // explicitly in event listeners where we have full context
    if (isRabbitContext(context)) {
      return next.handle();
    }

    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();

    // Extract context information
    const user = (request as any).user;
    const ipAddress = this.extractIpAddress(request);
    const userAgent = request.headers['user-agent'] || null;

    // Get geolocation asynchronously (non-blocking)
    this.geolocationService
      .getGeolocation(ipAddress)
      .then((geolocation) => {
        // Store context in request for use by controllers
        (request as any).auditContext = {
          ipAddress,
          userAgent,
          userId: user?.id || null,
          geolocation,
        };
      })
      .catch(() => {
        // If geolocation fails, store context without it
        (request as any).auditContext = {
          ipAddress,
          userAgent,
          userId: user?.id || null,
          geolocation: null,
        };
      });

    return next.handle().pipe(
      tap({
        next: (_data) => {
          // Success - audit logging will be handled by individual controllers
          // for specific actions (create, update, delete, etc.)
        },
        error: (_error) => {
          // Error - could log failed attempts here if needed
        },
      }),
    );
  }

  /**
   * Extract IP address from request
   * Handles proxies (X-Forwarded-For, X-Real-IP)
   */
  private extractIpAddress(request: Request): string | null {
    const xForwardedFor = request.headers['x-forwarded-for'];
    const xRealIp = request.headers['x-real-ip'];

    if (xForwardedFor) {
      // X-Forwarded-For can contain multiple IPs, take the first one
      const ips = Array.isArray(xForwardedFor)
        ? xForwardedFor[0]
        : xForwardedFor;
      return ips.split(',')[0].trim();
    }

    if (xRealIp) {
      return Array.isArray(xRealIp) ? xRealIp[0] : xRealIp;
    }

    return request.ip || null;
  }
}
