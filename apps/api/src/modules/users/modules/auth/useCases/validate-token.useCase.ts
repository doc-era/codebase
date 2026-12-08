import { Injectable } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import * as jwt from 'jsonwebtoken';
import { verifyUserAccessToken } from '../../../../../shared/auth/jwt-config';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { User } from '../../../../../database/models/user.model';

type Params = {
  token: string;
};

type Response = {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
  };
};

@Injectable()
export class ValidateTokenUseCase implements IUseCase<Params, Response> {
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

    try {
      // Verify JWT token
      const decoded = verifyUserAccessToken(token);

      // Find user by ID from token
      const user = await this.userModel.findByPk(decoded.sub, {
        transaction,
      });

      if (!user) {
        throw new Error('Usuário não encontrado');
      }

      // Check if user is active
      if (!user.isActive) {
        throw new Error('Conta está desativada');
      }

      return {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          isActive: user.isActive,
        },
      };
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Token inválido');
      }
      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Token expirado');
      }
      throw error;
    }
  }
}
