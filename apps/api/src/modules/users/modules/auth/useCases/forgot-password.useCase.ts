import { defaultLocale, type Locale } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { User } from '../../../../../database/models/user.model';
import { InjectModel } from '@nestjs/sequelize';
import { GenerateRandomTokenUseCase } from '../../../../../shared/useCases/generate-random-token.useCase';
import { ResetPasswordEmailUseCase } from '../../../../email/emails/resetPassword.useCase';

type Params = {
  locale?: Locale;
  email: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ForgotPasswordUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ForgotPasswordUseCase.name);

  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(User) private readonly userModel: typeof User,
    private readonly generateRandomTokenUseCase: GenerateRandomTokenUseCase,
    private readonly resetPasswordEmailUseCase: ResetPasswordEmailUseCase,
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
      where: { email: email.toLowerCase() },
      transaction,
    });

    if (!user) {
      // Don't reveal if user exists or not for security
      return {
        message: this.i18n.t(locale, 'auth.api.passwordResetRequested'),
      };
    }

    // Check if user is active
    if (!user.isActive) {
      return {
        message: this.i18n.t(locale, 'auth.api.passwordResetRequested'),
      };
    }

    // Generate reset token
    const { token: resetToken } = await this.generateRandomTokenUseCase.execute(
      {
        length: 32,
      },
    );
    const resetExpires = new Date();
    resetExpires.setHours(resetExpires.getHours() + 24); // 24 hours expiry

    // Update user with reset token
    await this.userModel.update(
      {
        passwordResetToken: resetToken,
        passwordResetExpiresAt: resetExpires,
      },
      { where: { id: user.id }, transaction },
    );

    // Send email after commit
    transaction.afterCommit(async () => {
      try {
        const frontendUrl =
          this.configService.getOrThrow<string>('FRONTEND_URL');
        const resetLink = `${frontendUrl}/auth/reset-password?token=${resetToken}`;

        // The e-mail follows the user's saved language, not the request's.
        const emailLocale = await this.i18n.localeForUser(user.id);

        await this.resetPasswordEmailUseCase.execute({
          to: user.email,
          subject: this.i18n.t(
            emailLocale,
            'emails.auth.passwordReset.subject',
          ),
          locale: emailLocale,
          data: {
            firstName: user.firstName,
            resetLink,
          },
        });
      } catch (error) {
        this.logger.error(
          'Failed to send reset password email',
          error instanceof Error ? error.stack : '',
          {
            email: user.email,
          },
        );
      }
    });

    return {
      message: this.i18n.t(locale, 'auth.api.passwordResetRequested'),
    };
  }
}
