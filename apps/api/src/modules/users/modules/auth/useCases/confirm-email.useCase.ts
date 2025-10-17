import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import User from '../../../../../database/models/user.model';

type Params = {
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

    const { token } = params;

    // Find user by verification token
    const user = await this.userModel.findOne({
      where: {
        emailVerificationToken: token,
      },
      transaction,
    });

    if (!user) {
      throw new NotFoundException('Token de verificação inválido');
    }

    // Check if already verified
    if (user.emailVerifiedAt) {
      throw new BadRequestException('Email já foi verificado');
    }

    // Check if token expired
    if (
      user.emailVerificationExpiresAt &&
      new Date() > user.emailVerificationExpiresAt
    ) {
      throw new BadRequestException('Token de verificação expirou');
    }

    // Verify email
    user.emailVerifiedAt = new Date();
    user.emailVerificationToken = null;
    user.emailVerificationExpiresAt = null;
    await user.save({ transaction });

    return {
      message: 'Email verificado com sucesso',
    };
  }
}
