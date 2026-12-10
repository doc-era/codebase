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

@Module({
  imports: [
    PassportModule,
    EmailModule,
    SequelizeModule.forFeature([Subscription]),
  ],
  controllers: [PortalAuthController],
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
  ],
  exports: [PortalAuthGuard],
})
export class PortalModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Every /portal/* route (the global prefix is applied by Nest)
    consumer.apply(PortalOrgResolverMiddleware).forRoutes('portal');
  }
}
