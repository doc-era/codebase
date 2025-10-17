import { Injectable, NotFoundException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  id: string;
};

type Response = {
  message: string;
};

@Injectable()
export class DeletePermissionSetUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(AdminPermissionSet)
    private readonly permissionSetModel: typeof AdminPermissionSet,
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

    const { id } = params;

    // Find permission set
    const permissionSet = await this.permissionSetModel.findByPk(id, {
      transaction,
    });

    if (!permissionSet) {
      throw new NotFoundException('Conjunto de permissões não encontrado');
    }

    // Soft delete (paranoid)
    await permissionSet.destroy({ transaction });

    return {
      message: 'Conjunto de permissões excluído com sucesso',
    };
  }
}
