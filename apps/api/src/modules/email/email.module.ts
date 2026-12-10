import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SESClient } from '@aws-sdk/client-ses';
import { SendEmailUseCase } from './sendEmail.useCase';
import { BuildTemplatesUseCase } from './buildTemplates.useCase';
import { BuildHtmlTemplateUseCase } from './buildHtmlTemplate.useCase';
import { BuildTextTemplateUseCase } from './buildTextTemplate.useCase';
import { EmailVerificationEmailUseCase } from './emails/emailVerification.useCase';
import { ResetPasswordEmailUseCase } from './emails/resetPassword.useCase';
import { OrganizationInvitationEmailUseCase } from './emails/organizationInvitation.useCase';
import { PortalPasswordResetEmailUseCase } from './emails/portalPasswordReset.useCase';
import { PortalInvitationEmailUseCase } from './emails/portalInvitation.useCase';
import { PortalDocumentSharedEmailUseCase } from './emails/portalDocumentShared.useCase';
import { PortalDocumentRequestedEmailUseCase } from './emails/portalDocumentRequested.useCase';
import { PortalTaskCreatedEmailUseCase } from './emails/portalTaskCreated.useCase';
import { PortalTaskReminderEmailUseCase } from './emails/portalTaskReminder.useCase';
import { PortalDocumentRequestRejectedEmailUseCase } from './emails/portalDocumentRequestRejected.useCase';
import { SignatureInvitationEmailUseCase } from './emails/signatureInvitation.useCase';
import { InternalSignatureInvitationEmailUseCase } from './emails/internalSignatureInvitation.useCase';
import { SigningAccessCodeEmailUseCase } from './emails/signingAccessCode.useCase';
import { InternalSignedDocumentReadyEmailUseCase } from './emails/internalSignedDocumentReady.useCase';
import { ExternalSignedDocumentReadyEmailUseCase } from './emails/externalSignedDocumentReady.useCase';
import { DownloadAccessCodeEmailUseCase } from './emails/downloadAccessCode.useCase';
import { DateNotificationEmailUseCase } from './emails/dateNotification.useCase';
import { SignatureReminderEmailUseCase } from './emails/signatureReminder.useCase';
import { MailerModule } from '@nestjs-modules/mailer';

@Module({
  imports: [
    ConfigModule,
    MailerModule.forRootAsync({
      useFactory: () => ({
        transport: {
          // Local SMTP (MailHog). In Docker, set SMTP_HOST to the mailhog service name.
          host: process.env.SMTP_HOST ?? '127.0.0.1',
          port: Number(process.env.SMTP_PORT ?? 1025),
          secure: false,
          tls: {
            rejectUnauthorized: false,
          },
        },
      }),
    }),
  ],
  providers: [
    {
      provide: 'SES_CLIENT',
      useFactory: (configService: ConfigService) => {
        if (
          configService.get('NODE_ENV') === 'development' ||
          configService.get('NODE_ENV') === 'test'
        ) {
          return new SESClient({
            region: 'us-east-1',
            endpoint: 'http://127.0.0.1:9000',
            credentials: {
              accessKeyId: 'admin',
              secretAccessKey: 'admin123',
            },
          });
        }

        return new SESClient({
          region: configService.get<string>('AWS_REGION'),
        });
      },
      inject: [ConfigService],
    },
    SendEmailUseCase,
    BuildTemplatesUseCase,
    BuildHtmlTemplateUseCase,
    BuildTextTemplateUseCase,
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
  ],
  exports: [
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
  ],
})
export class EmailModule {}
