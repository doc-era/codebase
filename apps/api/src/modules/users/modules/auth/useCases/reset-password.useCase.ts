import { Injectable } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction, Op } from 'sequelize';
import * as bcrypt from 'bcrypt';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { User } from '../../../../../database/models/user.model';
import { InjectModel } from '@nestjs/sequelize';

type Params = {
  token: string;
  newPassword: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ResetPasswordUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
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
      throw new Error('Token de redefinição inválido ou expirado');
    }

    // Check if user is active
    if (!user.isActive) {
      throw new Error('Conta está desativada');
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update user password and clear reset token
    await user.update(
      {
        password: hashedPassword,
        passwordResetToken: null,
        passwordResetExpiresAt: null,
        failedLoginAttempts: 0, // Reset failed attempts
        lockedUntil: null, // Unlock account if locked
      },
      { where: { id: user.id }, transaction },
    );

    return {
      message: 'Senha foi redefinida com sucesso',
    };
  }
}
