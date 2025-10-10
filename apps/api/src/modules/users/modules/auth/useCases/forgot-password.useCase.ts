import { Injectable } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import * as crypto from 'crypto';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { User } from '../../../../../database/models/user.model';
import { InjectModel } from '@nestjs/sequelize';

type Params = {
  email: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ForgotPasswordUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(User) private readonly userModel: typeof User,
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

    const { email } = params;

    // Find user by email
    const user = await this.userModel.findOne({
      where: { email },
      transaction,
    });

    if (!user) {
      // Don't reveal if user exists or not for security
      return {
        message:
          'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
      };
    }

    // Check if user is active
    if (!user.isActive) {
      return {
        message:
          'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
      };
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetExpires = new Date();
    resetExpires.setHours(resetExpires.getHours() + 1); // 1 hour expiry

    // Update user with reset token
    await this.userModel.update(
      {
        passwordResetToken: resetToken,
        passwordResetExpiresAt: resetExpires,
      },
      { where: { id: user.id }, transaction },
    );

    // TODO: Send email with reset link
    // For now, we'll just return success message
    // In production, you would send an email with the reset token

    return {
      message:
        'If an account with that email exists, a password reset link has been sent.',
    };
  }
}
