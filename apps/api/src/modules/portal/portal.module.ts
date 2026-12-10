import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { SequelizeModule } from '@nestjs/sequelize';
import Subscription from '../../database/models/subscription.model';
import { EmailModule } from '../email/email.module';
import { CheckCustomerProductActiveUseCase } from '../organizations/modules/customers/useCases/check-customer-product-active.useCase';
import { PortalAuthGuard } from './auth/portal-auth.guard';
import { PortalJwtStrategy } from './auth/portal-jwt.strategy';
import { PortalAuthController } from './auth/portal-auth.controller';
import { PortalOrgResolverMiddleware } from './auth/portal-org-resolver.middleware';
import { ResolvePortalOrganizationUseCase } from './auth/resolve-portal-organization.useCase';
import { PortalLoginUseCase } from './auth/portal-login.useCase';
import { ActivatePortalAccountUseCase } from './auth/activate-portal-account.useCase';
import { PortalForgotPasswordUseCase } from './auth/portal-forgot-password.useCase';
import { PortalResetPasswordUseCase } from './auth/portal-reset-password.useCase';
import { GetPortalMeUseCase } from './auth/get-portal-me.useCase';
import { PortalAttemptLimiter } from './auth/portal-attempt-limiter';
import { StorageModule } from '../storage/storage.module';
import { PortalDocumentsController } from './documents/portal-documents.controller';
import { ListPortalDocumentsUseCase } from './documents/list-portal-documents.useCase';
import { GetPortalDocumentUseCase } from './documents/get-portal-document.useCase';
import { GetPortalDocumentFileUseCase } from './documents/get-portal-document-file.useCase';

@Module({
  imports: [
    PassportModule,
    EmailModule,
    StorageModule,
    SequelizeModule.forFeature([Subscription]),
  ],
  controllers: [PortalAuthController, PortalDocumentsController],
  providers: [
    PortalJwtStrategy,
    PortalAuthGuard,
    PortalOrgResolverMiddleware,
    CheckCustomerProductActiveUseCase,
    ResolvePortalOrganizationUseCase,
    PortalLoginUseCase,
    ActivatePortalAccountUseCase,
    PortalForgotPasswordUseCase,
    PortalResetPasswordUseCase,
    GetPortalMeUseCase,
    PortalAttemptLimiter,
    ListPortalDocumentsUseCase,
    GetPortalDocumentFileUseCase,
    GetPortalDocumentUseCase,
  ],
  exports: [PortalAuthGuard],
})
export class PortalModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Every /portal/* route (the global prefix is applied by Nest)
    consumer.apply(PortalOrgResolverMiddleware).forRoutes('portal');
  }
}
