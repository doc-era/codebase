import { Injectable, ConflictException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Product from '../../../../../database/models/product.model';

type Params = {
  name: string;
  description: string;
  slug: string;
  price: number;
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
export class CreateProductUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Product) private readonly productModel: typeof Product,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const {
      name,
      description,
      slug,
      price,
      currency = 'BRL',
      isAvailable = true,
    } = params;

    // Validate slug uniqueness
    const existingProduct = await this.productModel.findOne({
      where: { slug },
      transaction,
    });

    if (existingProduct) {
      throw new ConflictException(`Já existe um produto com o slug "${slug}"`);
    }

    // Create product
    const product = await this.productModel.create(
      {
        name,
        description,
        slug: slug.toLowerCase(),
        price,
        currency: currency.toUpperCase(),
        isAvailable,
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
