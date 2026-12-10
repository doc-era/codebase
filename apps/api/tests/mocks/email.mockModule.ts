import { createMock } from '@golevelup/ts-jest';
import { Global, Module } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import { SendEmailUseCase } from '../../src/modules/email/sendEmail.useCase';
import { BuildTemplatesUseCase } from '../../src/modules/email/buildTemplates.useCase';
import { BuildHtmlTemplateUseCase } from '../../src/modules/email/buildHtmlTemplate.useCase';
import { BuildTextTemplateUseCase } from '../../src/modules/email/buildTextTemplate.useCase';
import { EmailVerificationEmailUseCase } from '../../src/modules/email/emails/emailVerification.useCase';
import { ResetPasswordEmailUseCase } from '../../src/modules/email/emails/resetPassword.useCase';
import { OrganizationInvitationEmailUseCase } from '../../src/modules/email/emails/organizationInvitation.useCase';
import { PortalPasswordResetEmailUseCase } from '../../src/modules/email/emails/portalPasswordReset.useCase';
import { PortalInvitationEmailUseCase } from '../../src/modules/email/emails/portalInvitation.useCase';
import { PortalDocumentSharedEmailUseCase } from '../../src/modules/email/emails/portalDocumentShared.useCase';
import { PortalDocumentRequestedEmailUseCase } from '../../src/modules/email/emails/portalDocumentRequested.useCase';
import { PortalTaskCreatedEmailUseCase } from '../../src/modules/email/emails/portalTaskCreated.useCase';
import { PortalTaskReminderEmailUseCase } from '../../src/modules/email/emails/portalTaskReminder.useCase';
import { PortalDocumentRequestRejectedEmailUseCase } from '../../src/modules/email/emails/portalDocumentRequestRejected.useCase';
import { SignatureInvitationEmailUseCase } from '../../src/modules/email/emails/signatureInvitation.useCase';
import { InternalSignatureInvitationEmailUseCase } from '../../src/modules/email/emails/internalSignatureInvitation.useCase';
import { SigningAccessCodeEmailUseCase } from '../../src/modules/email/emails/signingAccessCode.useCase';
import { InternalSignedDocumentReadyEmailUseCase } from '../../src/modules/email/emails/internalSignedDocumentReady.useCase';
import { ExternalSignedDocumentReadyEmailUseCase } from '../../src/modules/email/emails/externalSignedDocumentReady.useCase';
import { DownloadAccessCodeEmailUseCase } from '../../src/modules/email/emails/downloadAccessCode.useCase';
import { DateNotificationEmailUseCase } from '../../src/modules/email/emails/dateNotification.useCase';
import { SignatureReminderEmailUseCase } from '../../src/modules/email/emails/signatureReminder.useCase';

const emailUseCases = [
  EmailVerificationEmailUseCase,
  ResetPasswordEmailUseCase,
  OrganizationInvitationEmailUseCase,
  PortalInvitationEmailUseCase,
  PortalDocumentSharedEmailUseCase,
  PortalDocumentRequestedEmailUseCase,
  PortalTaskCreatedEmailUseCase,
  PortalTaskReminderEmailUseCase,
  PortalDocumentRequestRejectedEmailUseCase,
  PortalPasswordResetEmailUseCase,
  SignatureInvitationEmailUseCase,
  InternalSignatureInvitationEmailUseCase,
  SigningAccessCodeEmailUseCase,
  InternalSignedDocumentReadyEmailUseCase,
  ExternalSignedDocumentReadyEmailUseCase,
  DownloadAccessCodeEmailUseCase,
  DateNotificationEmailUseCase,
  SignatureReminderEmailUseCase,
];

/**
 * Drop-in replacement for EmailModule in lightweight test modules.
 *
 * Keeps the real email use cases and template rendering (so specs can spy on
 * e.g. `ResetPasswordEmailUseCase.execute` or assert on rendered content) but
 * replaces the SMTP transport with a mock. `SES_CLIENT` comes from
 * `MockExternalClientsModule`, and `SendEmailUseCase` short-circuits when
 * NODE_ENV=test, so nothing leaves the process.
 *
 * Usage: `createTestModuleBuilder({ imports: [MockEmailModule], providers: [...] })`
 */
@Global()
@Module({
  providers: [
    { provide: MailerService, useValue: createMock<MailerService>() },
    SendEmailUseCase,
    BuildTemplatesUseCase,
    BuildHtmlTemplateUseCase,
    BuildTextTemplateUseCase,
    ...emailUseCases,
  ],
  exports: [SendEmailUseCase, ...emailUseCases],
})
export class MockEmailModule {}
