import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_INTERCEPTOR, APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { HttpThrottlerGuard } from './shared/throttle/http-throttler.guard';
import { buildThrottlerOptions } from './shared/throttle/throttle-limits';
import { SharedModule } from './shared/shared.module';
import { I18nModule } from './shared/i18n/i18n.module';
import { UsersModule } from './modules/users/users.modules';
import { DatabaseModule } from './database/database.module';
import { StorageModule } from './modules/storage/storage.module';
import { AdminModule } from './modules/admin/admin.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { PublicModule } from './modules/public/public.module';
import { PortalModule } from './modules/portal/portal.module';
import { HttpLoggingInterceptor } from './shared/interceptors/http-logging.interceptor';
import { AllExceptionsFilter } from './shared/filters/all-exceptions.filter';
import { HealthController } from './health.controller';
import { EventsModule } from './modules/events/events.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuditInterceptor } from './modules/audit/audit.interceptor';
import { BiometricVerificationModule } from './modules/biometric-verification/biometric-verification.module';
import { ScheduledJobsModule } from './modules/scheduled-jobs/scheduled-jobs.module';
import { LoggerModule } from 'nestjs-pino';
import { CsrfGuard } from './shared/csrf/csrf.guard';
import { SentryModule } from '@sentry/nestjs/setup';

@Module({
  imports: [
    SentryModule.forRoot(),
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (config: ConfigService) => {
        const logLevel = config.get('LOG_LEVEL', 'debug');
        const transport =
          config.get('NODE_ENV') === 'development'
            ? { target: 'pino-pretty' }
            : null;

        return {
          pinoHttp: {
            level: logLevel,
            transport,
          },
        };
      },
    }),
    ThrottlerModule.forRoot(buildThrottlerOptions()),
    DatabaseModule,
    EventsModule,
    AuditModule,
    SharedModule,
    I18nModule,
    StorageModule,
    UsersModule,
    AdminModule,
    OrganizationsModule,
    PublicModule,
    PortalModule,
    BiometricVerificationModule,
    ScheduledJobsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      // Per-IP rate limit on every HTTP route; see shared/throttle/throttle-limits.ts
      provide: APP_GUARD,
      useClass: HttpThrottlerGuard,
    },
    {
      // Double-submit CSRF check for cookie-authenticated writes
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: HttpLoggingInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
