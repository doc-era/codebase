import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import ShopeeCredential from '../../../database/models/shopee-credential.model';

type Params = {
  id: string;
  userId: string;
};

type Response = {
  success: boolean;
  message: string;
};

@Injectable()
export class DeleteShopeeCredentialUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(ShopeeCredential)
    private readonly shopeeCredentialModel: typeof ShopeeCredential,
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

    const { id, userId } = params;

    // Find credential by id and userId (security check)
    const credential = await this.shopeeCredentialModel.findOne({
      where: { id, userId },
      transaction,
    });

    if (!credential) {
      throw new Error(
        'Credenciais do Shopee não encontradas ou não pertencem ao usuário',
      );
    }

    // Perform hard delete
    await this.shopeeCredentialModel.destroy({
      where: { id, userId },
      transaction,
    });

    return {
      success: true,
      message: 'Credenciais do Shopee removidas com sucesso',
    };
  }
}
