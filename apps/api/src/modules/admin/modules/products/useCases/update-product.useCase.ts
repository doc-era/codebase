import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Product from '../../../../../database/models/product.model';

type Params = {
  productId: string;
  name?: string;
  description?: string;
  slug?: string;
  price?: number;
  currency?: string;
  isAvailable?: boolean;
};

type Response = {
  product: {
    id: string;
    name: string;
    description: string;
    slug: string;
    price: number;
    currency: string;
    isAvailable: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
};

@Injectable()
export class UpdateProductUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Product) private readonly productModel: typeof Product,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { productId, name, description, slug, price, currency, isAvailable } =
      params;

    // Find product
    const product = await this.productModel.findByPk(productId, {
      transaction,
    });

    if (!product) {
      throw new NotFoundException('Produto não encontrado');
    }

    // Validate slug uniqueness if changed
    if (slug && slug !== product.slug) {
      const existingProduct = await this.productModel.findOne({
        where: { slug: slug.toLowerCase() },
        transaction,
      });

      if (existingProduct) {
        throw new ConflictException(
          `Já existe um produto com o slug "${slug}"`,
        );
      }
    }

    // Update product
    await product.update(
      {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(slug !== undefined && { slug: slug.toLowerCase() }),
        ...(price !== undefined && { price }),
        ...(currency !== undefined && { currency: currency.toUpperCase() }),
        ...(isAvailable !== undefined && { isAvailable }),
      },
      { transaction },
    );

    return {
      product: {
        id: product.id,
        name: product.name,
        description: product.description,
        slug: product.slug,
        price: Number(product.price),
        currency: product.currency,
        isAvailable: product.isAvailable,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      },
    };
  }
}
