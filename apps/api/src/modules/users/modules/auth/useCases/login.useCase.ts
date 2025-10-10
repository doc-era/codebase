import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { User } from '../../../../../database/models/user.model';
import { InjectModel } from '@nestjs/sequelize';

type Params = {
  email: string;
  password: string;
};

type Response = {
  user: {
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

    const { email, password } = params;

    // Find user by email
    const user = await User.findOne({
      where: { email },
      transaction,
    });

    if (!user) {
      throw new UnauthorizedException('Email ou senha inválidos');
    }

    // Check if user is active
    if (!user.isActive) {
      throw new UnauthorizedException('Conta está desativada');
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException('Conta está temporariamente bloqueada');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      // Increment failed login attempts
      await user.increment('failedLoginAttempts');

      // Lock account if too many failed attempts
      if (user.failedLoginAttempts >= 5) {
        const lockUntil = new Date();
        lockUntil.setMinutes(lockUntil.getMinutes() + 30);
        await user.update({ lockedUntil: lockUntil }, { transaction });
      }

      throw new UnauthorizedException('Email ou senha inválidos');
    }

    // Reset failed login attempts on successful login
    if (user.failedLoginAttempts > 0) {
      await user.update(
        {
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastLoginAt: new Date(),
        },
        { transaction },
      );
    } else {
      await user.update({ lastLoginAt: new Date() }, { transaction });
    }

    // Generate JWT token
    const payload = {
      sub: user.id,
      email: user.email,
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
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
      },
      accessToken,
    };
  }
}
