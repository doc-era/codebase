import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import * as bcrypt from 'bcrypt';
import { Admin } from '../../../../../database/models/admin.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  id: string;
  newPassword: string;
  confirmPassword: string;
  currentAdminId: string;
  hasEditPermission: boolean;
};

type Response = {
  message: string;
};

@Injectable()
export class ChangeAdminPasswordUseCase implements IUseCase<Params, Response> {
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

    const {
      id,
      newPassword,
      confirmPassword,
      currentAdminId,
      hasEditPermission,
    } = params;

    // Validate passwords match
    if (newPassword !== confirmPassword) {
      throw new BadRequestException('As senhas não coincidem');
    }

    // Check authorization: must be self or have edit permission
    const isSelf = id === currentAdminId;
    if (!isSelf && !hasEditPermission) {
      throw new ForbiddenException(
        'Você não tem permissão para alterar a senha de outro administrador',
      );
    }

    // Find admin
    const admin = await this.adminModel.findByPk(id, { transaction });

    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    admin.password = hashedPassword;
    await admin.save({ transaction });

    return {
      message: 'Senha alterada com sucesso',
    };
  }
}
