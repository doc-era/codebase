import { defaultLocale, type Locale } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '@nestjs/config';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import User from '../../../../../database/models/user.model';
import { EmailVerificationEmailUseCase } from '../../../../email/emails/emailVerification.useCase';
import { GenerateRandomTokenUseCase } from '../../../../../shared/useCases/generate-random-token.useCase';

type Params = {
  locale?: Locale;
  email: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ResendVerificationEmailUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ResendVerificationEmailUseCase.name);

  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
    private readonly generateRandomTokenUseCase: GenerateRandomTokenUseCase,
    private readonly emailVerificationEmailUseCase: EmailVerificationEmailUseCase,
    private readonly configService: ConfigService,
    private readonly i18n: I18nService,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const locale = params.locale ?? defaultLocale;
    const { email } = params;

    // Find user by email
    const user = await this.userModel.findOne({
      where: {
        email: email.toLowerCase(),
      },
      transaction,
    });

    // Same answer whether the e-mail is unknown, already verified or pending,
    // so this route can't be used to check which e-mails have accounts (#113).
    const response = {
      message: this.i18n.t(locale, 'auth.api.verificationSent'),
    };

    if (!user || user.emailVerifiedAt) {
      return response;
    }

    // Generate new verification token
    const { token: verificationToken } =
      await this.generateRandomTokenUseCase.execute();
    const verificationExpiresAt = new Date();

    verificationExpiresAt.setHours(verificationExpiresAt.getHours() + 24); // 24 hours

    await this.userModel.update(
      {
        emailVerificationToken: verificationToken,
        emailVerificationExpiresAt: verificationExpiresAt,
      },
      { where: { id: user.id }, transaction },
    );

    // Send verification email after commit (don't fail if email fails)
    transaction.afterCommit(async () => {
      try {
        const frontendUrl =
          this.configService.getOrThrow<string>('FRONTEND_URL');
        const confirmationLink = `${frontendUrl}/auth/confirm-email?token=${verificationToken}`;

        const emailLocale = await this.i18n.localeForUser(user.id);

        await this.emailVerificationEmailUseCase.execute({
          to: user.email,
          subject: this.i18n.t(emailLocale, 'emails.auth.verification.subject'),
          locale: emailLocale,
          data: {
            firstName: user.firstName,
            confirmationLink,
          },
        });
      } catch (error) {
        this.logger.error(
          'Failed to send verification email',
          error instanceof Error ? error.stack : '',
          {
            email: user.email,
          },
        );
      }
    });

    return response;
  }
}
