import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { User } from '../../../../../database/models/user.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  userId: string;
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  cpf: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class ProfileUseCase implements IUseCase<Params, Response> {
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

    const { userId } = params;

    const user = await this.userModel.findByPk(userId, {
      attributes: [
        'id',
        'email',
        'firstName',
        'lastName',
        'phone',
        'cpf',
        'isActive',
        'lastLoginAt',
        'createdAt',
        'updatedAt',
      ],
      transaction,
    });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      cpf: user.cpf,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
