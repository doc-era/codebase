import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import type { Locale } from '@doc-era/i18n';
import { User } from '../../../../../database/models/user.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { cleanDocument } from '../../../../../shared/validators/document.validator';

type Params = {
  userId: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  cpf?: string;
  language?: Locale;
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  cpf: string | null;
  isActive: boolean;
  language: Locale;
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

    const { userId, firstName, lastName, phone, cpf, language } = params;

    const user = await this.userModel.findByPk(userId, { transaction });

    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.auth.userNotFound');
    }

    // Check if phone is already in use by another user
    if (phone && phone !== user.phone) {
      const existingUserWithPhone = await this.userModel.findOne({
        where: { phone },
        transaction,
      });

      if (existingUserWithPhone && existingUserWithPhone.id !== userId) {
        throw new AppException(HttpStatus.CONFLICT, 'errors.auth.phoneInUse');
      }
    }

    // Check if CPF is already in use by another user
    if (cpf !== undefined) {
      const cleanCPF = cpf ? cleanDocument(cpf) : null;
      if (
        cleanCPF &&
        cleanCPF !== (user.cpf ? cleanDocument(user.cpf) : null)
      ) {
        const existingUserWithCPF = await this.userModel.findOne({
          where: { cpf: cleanCPF },
          transaction,
        });

        if (existingUserWithCPF && existingUserWithCPF.id !== userId) {
          throw new AppException(HttpStatus.CONFLICT, 'errors.auth.cpfInUse');
        }
      }
    }

    // Update only provided fields
    const updateData: Partial<User> = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (phone !== undefined) updateData.phone = phone || null;
    if (language !== undefined) updateData.language = language;
    if (cpf !== undefined) {
      updateData.cpf = cpf ? cleanDocument(cpf) : null;
    }

    await user.update(updateData, { transaction });

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      cpf: user.cpf,
      isActive: user.isActive,
      language: user.language,
      updatedAt: user.updatedAt,
    };
  }
}
