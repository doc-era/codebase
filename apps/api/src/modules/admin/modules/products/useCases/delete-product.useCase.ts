import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Product from '../../../../../database/models/product.model';

type Params = {
  productId: string;
};

type Response = {
  message: string;
};

@Injectable()
export class DeleteProductUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Product) private readonly productModel: typeof Product,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { productId } = params;

    const product = await this.productModel.findByPk(productId, {
      transaction,
    });

    if (!product) {
      throw new NotFoundException('Produto não encontrado');
    }

    await product.destroy({ transaction });

    return {
      message: 'Produto deletado com sucesso',
    };
  }
}
