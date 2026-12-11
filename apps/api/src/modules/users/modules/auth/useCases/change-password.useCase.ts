import { defaultLocale, type Locale } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import * as bcrypt from 'bcrypt';
import { User } from '../../../../../database/models/user.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  locale?: Locale;
  userId: string;
  currentPassword: string;
  newPassword: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ChangePasswordUseCase implements IUseCase<Params, Response> {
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
    const { userId, currentPassword, newPassword } = params;

    const user = await this.userModel.findByPk(userId, { transaction });

    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.auth.userNotFound');
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password,
    );

    if (!isPasswordValid) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.auth.currentPasswordIncorrect',
      );
    }

    // Check if new password is different from current
    const isSamePassword = await bcrypt.compare(newPassword, user.password);
    if (isSamePassword) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.auth.newPasswordSameAsCurrent',
      );
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password and set lastPasswordChangedAt to invalidate existing tokens
    await user.update(
      {
        password: hashedPassword,
        lastPasswordChangedAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
      { transaction },
    );

    return {
      message: this.i18n.t(locale, 'auth.api.passwordChanged'),
    };
  }
}
