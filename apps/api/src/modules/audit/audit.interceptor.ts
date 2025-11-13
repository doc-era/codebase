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
import { getClientIp } from '../../shared/utils/get-client-ip';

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
    const ipAddress = getClientIp(request) || null;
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
}
