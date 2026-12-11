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
import { UpdatePortalLanguageUseCase } from './auth/update-portal-language.useCase';
import { PortalAttemptLimiter } from './auth/portal-attempt-limiter';
import { StorageModule } from '../storage/storage.module';
import { PortalDocumentsController } from './documents/portal-documents.controller';
import { ListPortalDocumentsUseCase } from './documents/list-portal-documents.useCase';
import { GetPortalDocumentUseCase } from './documents/get-portal-document.useCase';
import { GetPortalDocumentFileUseCase } from './documents/get-portal-document-file.useCase';
import { CustomersModule } from '../organizations/modules/customers/customers.module';
import { DocumentsModule } from '../organizations/modules/documents/documents.module';
import { NotificationsModule } from '../organizations/modules/notifications/notifications.module';
import { DocumentSignerModule } from '../organizations/modules/document-signer/document-signer.module';
import { AuditModule } from '../audit/audit.module';
import { PortalSignaturesController } from './signatures/portal-signatures.controller';
import { ListPortalSignaturesUseCase } from './signatures/list-portal-signatures.useCase';
import { GetPortalSignatureUseCase } from './signatures/get-portal-signature.useCase';
import { GetPortalSignatureFileUseCase } from './signatures/get-portal-signature-file.useCase';
import { DeclinePortalSignatureUseCase } from './signatures/decline-portal-signature.useCase';
import { StartPortalBiometricUseCase } from './signatures/start-portal-biometric.useCase';
import { CheckPortalBiometricUseCase } from './signatures/check-portal-biometric.useCase';
import { CreatePortalSignatureImageUseCase } from './signatures/create-portal-signature-image.useCase';
import { SignPortalSignatureUseCase } from './signatures/sign-portal-signature.useCase';
import { BiometricVerificationModule } from '../biometric-verification/biometric-verification.module';
import { PortalRequestsController } from './requests/portal-requests.controller';
import { ListPortalRequestsUseCase } from './requests/list-portal-requests.useCase';
import { CreatePortalUploadUrlUseCase } from './requests/create-portal-upload-url.useCase';
import { SubmitPortalRequestUseCase } from './requests/submit-portal-request.useCase';
import { PortalTasksController } from './tasks/portal-tasks.controller';
import { ListPortalTasksUseCase } from './tasks/list-portal-tasks.useCase';
import { CompletePortalTaskUseCase } from './tasks/complete-portal-task.useCase';

@Module({
  imports: [
    PassportModule,
    EmailModule,
    StorageModule,
    // Request submit: client folder, documents and member notifications
    CustomersModule,
    DocumentsModule,
    NotificationsModule,
    // Signatures: decline, signature image, biometric attach and signing
    // reuse the signer's use cases and SignatureCoreService
    DocumentSignerModule,
    BiometricVerificationModule,
    AuditModule,
    SequelizeModule.forFeature([Subscription]),
  ],
  controllers: [
    PortalAuthController,
    PortalDocumentsController,
    PortalRequestsController,
    PortalTasksController,
    PortalSignaturesController,
  ],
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
    UpdatePortalLanguageUseCase,
    PortalAttemptLimiter,
    ListPortalDocumentsUseCase,
    GetPortalDocumentFileUseCase,
    GetPortalDocumentUseCase,
    ListPortalRequestsUseCase,
    CreatePortalUploadUrlUseCase,
    SubmitPortalRequestUseCase,
    ListPortalTasksUseCase,
    CompletePortalTaskUseCase,
    ListPortalSignaturesUseCase,
    GetPortalSignatureUseCase,
    GetPortalSignatureFileUseCase,
    DeclinePortalSignatureUseCase,
    StartPortalBiometricUseCase,
    CheckPortalBiometricUseCase,
    CreatePortalSignatureImageUseCase,
    SignPortalSignatureUseCase,
  ],
  exports: [PortalAuthGuard],
})
export class PortalModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Every /portal/* route (the global prefix is applied by Nest)
    consumer.apply(PortalOrgResolverMiddleware).forRoutes('portal');
  }
}
