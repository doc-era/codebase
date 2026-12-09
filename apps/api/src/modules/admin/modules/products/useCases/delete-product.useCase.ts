import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ForeignKeyConstraintError, Transaction } from 'sequelize';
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

    // Subscriptions (current or past) and their history point to the product
    // (ON DELETE RESTRICT): deleting it is refused, hide it instead.
    try {
      await product.destroy({ transaction });
    } catch (error) {
      if (error instanceof ForeignKeyConstraintError) {
        throw new ConflictException(
          'Produto em uso por assinaturas não pode ser excluído. Torne-o indisponível em vez disso.',
        );
      }
      throw error;
    }

    return {
      message: 'Produto deletado com sucesso',
    };
  }
}
