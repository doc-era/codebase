import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { User } from '../../../../../database/models/user.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  userId: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  isActive: boolean;
  updatedAt: Date;
};

@Injectable()
export class UpdateProfileUseCase implements IUseCase<Params, Response> {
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

    const { userId, firstName, lastName, phone } = params;

    const user = await this.userModel.findByPk(userId, { transaction });

    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    // Check if phone is already in use by another user
    if (phone && phone !== user.phone) {
      const existingUserWithPhone = await this.userModel.findOne({
        where: { phone },
        transaction,
      });

      if (existingUserWithPhone && existingUserWithPhone.id !== userId) {
        throw new ConflictException('Este telefone já está em uso');
      }
    }

    // Update only provided fields
    const updateData: Partial<User> = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (phone !== undefined) updateData.phone = phone || null;

    await user.update(updateData, { transaction });

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      isActive: user.isActive,
      updatedAt: user.updatedAt,
    };
  }
}
