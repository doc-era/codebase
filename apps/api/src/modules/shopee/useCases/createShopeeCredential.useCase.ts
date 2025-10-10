import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import ShopeeCredential from '../../../database/models/shopee-credential.model';

type Params = {
  userId: string;
  appId: string;
  appSecret: string;
};

type Response = {
  id: string;
  userId: string;
  appId: string;
  createdAt: Date;
};

@Injectable()
export class CreateShopeeCredentialUseCase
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

    const { userId, appId, appSecret } = params;

    // Check if user already has credentials
    const existingCredential = await this.shopeeCredentialModel.findOne({
      where: { userId },
      transaction,
    });

    if (existingCredential) {
      throw new Error('Usuário já possui credenciais do Shopee configuradas');
    }

    // Create new credentials
    const credential = await this.shopeeCredentialModel.create(
      {
        userId,
        appId,
        appSecret,
      },
      { transaction },
    );

    return {
      id: credential.id,
      userId: credential.userId,
      appId: credential.appId,
      createdAt: credential.createdAt,
    };
  }
}
