import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import * as bcrypt from 'bcrypt';
import { Admin } from '../../../../../database/models/admin.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  adminId: string;
  currentPassword: string;
  newPassword: string;
};

type Response = {
  message: string;
};

@Injectable()
export class ChangeAdminPasswordUseCase implements IUseCase<Params, Response> {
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

    const { adminId, currentPassword, newPassword } = params;

    const admin = await this.adminModel.findByPk(adminId, { transaction });

    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      admin.password,
    );

    if (!isPasswordValid) {
      throw new BadRequestException('Senha atual incorreta');
    }

    // Check if new password is different from current
    const isSamePassword = await bcrypt.compare(newPassword, admin.password);
    if (isSamePassword) {
      throw new BadRequestException(
        'A nova senha deve ser diferente da senha atual',
      );
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await admin.update(
      {
        password: hashedPassword,
      },
      { transaction },
    );

    return {
      message: 'Senha alterada com sucesso',
    };
  }
}
