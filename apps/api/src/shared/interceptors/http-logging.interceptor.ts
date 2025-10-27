import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { CustomLoggerService } from '../logger/custom-logger.service';
import { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { isRabbitContext } from '@golevelup/nestjs-rabbitmq';

@Injectable()
export class HttpLoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: CustomLoggerService) {
    this.logger.setContext('HttpLoggingInterceptor');
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    if (isRabbitContext(context)) {
      return next.handle().pipe(
        tap({
          next: (_data) => {
            this.logger.log('RabbitMQ request completed');
          },
          error: (error) => {
            this.logger.error('RabbitMQ request failed', error.stack);
          },
        }),
      );
    }

    const { method, url, headers, body, ip } = request;
    const userAgent = headers['user-agent'] || '';
    const requestId = randomUUID();

    // Add requestId to request for tracking
    (request as any).requestId = requestId;

    const startTime = Date.now();

    // Log incoming request
    this.logger.log('Incoming Request', {
      requestId,
      method,
      url,
      ip,
      userAgent,
      body: this.sanitizeBody(body),
    });

    return next.handle().pipe(
      tap({
        next: (_data) => {
          const responseTime = Date.now() - startTime;
          const statusCode = response.statusCode;

          this.logger.log('Request Completed', {
            requestId,
            method,
            url,
            statusCode,
            responseTime,
          });
        },
        error: (error) => {
          const responseTime = Date.now() - startTime;
          const statusCode = error.status || 500;

          this.logger.error('Request Failed', error.stack, {
            requestId,
            method,
            url,
            statusCode,
            responseTime,
            errorMessage: error.message,
          });
        },
      }),
    );
  }

  private sanitizeBody(body: any): any {
    if (!body) return body;

    const sensitiveFields = [
      'password',
      'confirmPassword',
      'token',
      'accessToken',
      'refreshToken',
      'secret',
      'apiKey',
      'emailVerificationToken',
      'resetPasswordToken',
    ];

    const sanitized = { ...body };

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '***REDACTED***';
      }
    }

    return sanitized;
  }
}
