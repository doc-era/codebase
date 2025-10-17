import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Admin } from '../../../../../database/models/admin.model';
import { InjectModel } from '@nestjs/sequelize';

type Params = {
  email: string;
  password: string;
};

type Response = {
  admin: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    lastLoginAt: Date | null;
  };
  accessToken: string;
};

@Injectable()
export class LoginUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(Admin) private readonly adminModel: typeof Admin,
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

    const { email, password } = params;

    // Find admin by email
    const admin = await this.adminModel.findOne({
      where: { email },
      transaction,
    });

    if (!admin) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    // Check if admin is active
    if (!admin.isActive) {
      throw new UnauthorizedException('Conta está desativada');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, admin.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    // Update last login timestamp
    await this.adminModel.update(
      { lastLoginAt: new Date() },
      { where: { id: admin.id }, transaction },
    );

    // Generate JWT token
    const payload = {
      sub: admin.id,
      email: admin.email,
      type: 'admin',
      iat: Math.floor(Date.now() / 1000),
    };

    const accessToken = jwt.sign(
      payload,
      process.env.JWT_PRIVATE_KEY || 'secret',
      {
        expiresIn: '24h',
      },
    );

    return {
      admin: {
        id: admin.id,
        email: admin.email,
        firstName: admin.firstName,
        lastName: admin.lastName,
        isActive: admin.isActive,
        lastLoginAt: admin.lastLoginAt,
      },
      accessToken,
    };
  }
}
