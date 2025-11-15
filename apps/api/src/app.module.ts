import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR, APP_FILTER } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { SharedModule } from './shared/shared.module';
import { UsersModule } from './modules/users/users.modules';
import { DatabaseModule } from './database/database.module';
import { StorageModule } from './modules/storage/storage.module';
import { AdminModule } from './modules/admin/admin.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { PublicModule } from './modules/public/public.module';
import { CustomLoggerService } from './shared/logger/custom-logger.service';
import { HttpLoggingInterceptor } from './shared/interceptors/http-logging.interceptor';
import { AllExceptionsFilter } from './shared/filters/all-exceptions.filter';
import { HealthController } from './health.controller';
import { EventsModule } from './modules/events/events.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuditInterceptor } from './modules/audit/audit.interceptor';
import { BiometricVerificationModule } from './modules/biometric-verification/biometric-verification.module';
import { ScheduledJobsModule } from './modules/scheduled-jobs/scheduled-jobs.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 60 seconds
        limit: 10, // 10 requests per ttl
      },
    ]),
    DatabaseModule,
    EventsModule,
    AuditModule,
    SharedModule,
    StorageModule,
    UsersModule,
    AdminModule,
    OrganizationsModule,
    PublicModule,
    BiometricVerificationModule,
    ScheduledJobsModule,
  ],
  controllers: [HealthController],
  providers: [
    CustomLoggerService,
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
