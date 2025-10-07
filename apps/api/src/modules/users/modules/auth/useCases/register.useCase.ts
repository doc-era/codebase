import { Injectable } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Inject } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { User } from '../../../../../database/models/user.model';
import { Transaction } from 'sequelize';

type Params = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  createdAt: Date;
};

@Injectable()
export class RegisterUseCase implements IUseCase<Params, Response> {
  constructor(
    @Inject('SEQUELIZE')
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

    const { email, password, firstName, lastName } = params;

    // Check if user already exists
    const existingUser = await User.findOne({
      where: { email },
      transaction,
    });

    if (existingUser) {
      throw new Error('Usuário com este email já existe');
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await User.create(
      {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        isActive: true,
      },
      { transaction },
    );

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }
}
