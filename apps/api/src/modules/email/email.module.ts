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

@Module({
  imports: [ConfigModule],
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
  ],
  exports: [
    EmailVerificationEmailUseCase,
    ResetPasswordEmailUseCase,
    OrganizationInvitationEmailUseCase,
  ],
})
export class EmailModule {}
