import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { Admin } from '../../../../../database/models/admin.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  adminId: string;
  email?: string;
  firstName?: string;
  lastName?: string;
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  updatedAt: Date;
};

@Injectable()
export class UpdateAdminProfileUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Admin)
    private readonly adminModel: typeof Admin,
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

    const { adminId, email, firstName, lastName } = params;

    const admin = await this.adminModel.findByPk(adminId, { transaction });

    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    // Check if email is already in use by another admin
    if (email && email !== admin.email) {
      const existingAdminWithEmail = await this.adminModel.findOne({
        where: { email },
        transaction,
      });

      if (existingAdminWithEmail && existingAdminWithEmail.id !== adminId) {
        throw new ConflictException('Este email já está em uso');
      }
    }

    // Update only provided fields
    const updateData: Partial<Admin> = {};
    if (email !== undefined) updateData.email = email;
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;

    await admin.update(updateData, { transaction });

    return {
      id: admin.id,
      email: admin.email,
      firstName: admin.firstName,
      lastName: admin.lastName,
      isActive: admin.isActive,
      updatedAt: admin.updatedAt,
    };
  }
}
