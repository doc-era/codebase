import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { Admin } from '../../../../../database/models/admin.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  id: string;
  currentAdminId: string;
};

type Response = {
  message: string;
};

@Injectable()
export class DeleteAdminUseCase implements IUseCase<Params, Response> {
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

    const { id, currentAdminId } = params;

    // Cannot delete self
    if (id === currentAdminId) {
      throw new BadRequestException('Você não pode excluir a si mesmo');
    }

    // Find admin
    const admin = await this.adminModel.findByPk(id, { transaction });

    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    // Soft delete (paranoid)
    await admin.destroy({ transaction });

    return {
      message: 'Administrador excluído com sucesso',
    };
  }
}
