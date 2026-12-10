import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { SentryExceptionCaptured } from '@sentry/nestjs';
import { getClientIp } from '../utils/get-client-ip';
import { AuditService } from '../../modules/audit/audit.service';
import { AuditLookupService } from '../../modules/audit/services/audit-lookup.service';
import { auditEntryForRequest } from '../../modules/audit/audit-routes';
import { AuditAction } from '../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../database/enums/audit-resource-type.enum';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(
    private readonly auditService: AuditService,
    private readonly auditLookup: AuditLookupService,
  ) {}

  /**
   * Every refused request by a signed-in user is an audit event. Permission
   * guards throw before the audit interceptor runs, so they are caught here.
   * Routes that record their own refusals (`failure` in audit-routes.ts) are
   * left to the interceptor so nothing is counted twice.
   */
  private async recordAccessDenied(request: Request, message: string) {
    const user = (request as any).user;
    if (!user?.id || (request as any).route?.path?.startsWith('/admin')) return;
    const entry = auditEntryForRequest(
      request.method,
      (request as any).route?.path,
    );
    if (entry && !('skip' in entry) && entry.failure?.statuses.includes(403))
      return;

    const organizationId = (request.params as any)?.orgId ?? null;
    const memberId = organizationId
      ? await this.auditLookup.memberId(organizationId, user.id)
      : null;
    await this.auditService.log({
      organizationId,
      userId: user.id,
      memberId,
      action: AuditAction.ACCESS_DENIED,
      resourceType:
        entry && !('skip' in entry)
          ? entry.resource
          : AuditResourceType.ORGANIZATION,
      metadata: {
        details: {
          method: request.method,
          route: (request as any).route?.path ?? request.path,
          message,
        },
      },
      ipAddress: getClientIp(request) || null,
      userAgent: request.headers['user-agent'] || null,
      severity: 'warning',
    });
  }

  // Reports unexpected errors to Sentry; HttpExceptions (4xx/expected) are skipped.
  @SentryExceptionCaptured()
  catch(exception: unknown, host: ArgumentsHost) {
    // RabbitMQ handlers (and any other non-HTTP context) have no response to
    // write: rethrow so the dead-letter retry logic sees the real error.
    if (host.getType() !== 'http') throw exception;

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.message
        : 'Internal server error';

    const requestId = (request as any).requestId || 'unknown';

    console.error(exception);

    // Log the exception
    this.logger.error(
      `Exception: ${message}`,
      exception instanceof Error ? exception.stack : '',
      {
        requestId,
        method: request.method,
        url: request.url,
        statusCode: status,
        ip: getClientIp(request),
      },
    );

    if (status === HttpStatus.FORBIDDEN) {
      void this.recordAccessDenied(request, message).catch(() => undefined);
    }

    // Send error response
    response.status(status).json({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      requestId,
    });
  }
}
