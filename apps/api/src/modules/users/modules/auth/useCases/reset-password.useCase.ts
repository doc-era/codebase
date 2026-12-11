import { defaultLocale, type Locale } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { Sequelize } from 'sequelize-typescript';
import { Transaction, Op } from 'sequelize';
import * as bcrypt from 'bcrypt';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { User } from '../../../../../database/models/user.model';
import { InjectModel } from '@nestjs/sequelize';

type Params = {
  locale?: Locale;
  token: string;
  newPassword: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ResetPasswordUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ResetPasswordUseCase.name);

  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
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
    const { token, newPassword } = params;

    // Find user by reset token
    const user = await this.userModel.findOne({
      where: {
        passwordResetToken: token,
        passwordResetExpiresAt: {
          [Op.gt]: new Date(), // Token not expired
        },
      },
      transaction,
    });

    if (!user) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.auth.resetTokenInvalid',
      );
    }

    // Check if user is active
    if (!user.isActive) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.auth.accountDisabled',
      );
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update user password, clear reset token, and invalidate all sessions
    await user.update(
      {
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetExpiresAt: null,
        lastPasswordChangedAt: new Date(), // Invalidate all sessions
        failedLoginAttempts: 0, // Reset failed attempts
        lockedUntil: null, // Unlock account if locked
      },
      { transaction },
    );

    return {
      message: this.i18n.t(locale, 'auth.api.passwordReset'),
    };
  }
}
