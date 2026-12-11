import { defaultLocale, type Locale } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import User from '../../../../../database/models/user.model';

type Params = {
  locale?: Locale;
  token: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ConfirmEmailUseCase implements IUseCase<Params, Response> {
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
    const { token } = params;

    // Find user by verification token
    const user = await this.userModel.findOne({
      where: {
        emailVerificationToken: token,
      },
      transaction,
    });

    if (!user) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.auth.verificationTokenInvalid',
      );
    }

    // Check if already verified
    if (user.emailVerifiedAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.auth.emailAlreadyVerified',
      );
    }

    // Check if token expired
    if (
      user.emailVerificationExpiresAt &&
      new Date() > user.emailVerificationExpiresAt
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.auth.verificationTokenExpired',
      );
    }

    // Verify email
    user.emailVerifiedAt = new Date();
    user.emailVerificationToken = null;
    user.emailVerificationExpiresAt = null;
    await user.save({ transaction });

    return {
      message: this.i18n.t(locale, 'auth.api.emailVerified'),
    };
  }
}
