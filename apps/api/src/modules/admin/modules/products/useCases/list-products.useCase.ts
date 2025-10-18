import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Product from '../../../../../database/models/product.model';

type Params = {
  page?: number;
  limit?: number;
  search?: string;
  isAvailable?: boolean;
};

type Response = {
  products: Array<{
    id: string;
    name: string;
    description: string;
    slug: string;
    price: number;
    currency: string;
    isAvailable: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListProductsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Product) private readonly productModel: typeof Product,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { page = 1, limit = 10, search, isAvailable } = params;

    const offset = (page - 1) * limit;

    // Build where clause
    const where: any = {};

    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
        { slug: { [Op.iLike]: `%${search}%` } },
      ];
    }

    if (isAvailable !== undefined) {
      where.isAvailable = isAvailable;
    }

    // Get products with pagination
    const { rows: products, count: total } =
      await this.productModel.findAndCountAll({
        where,
        limit,
        offset,
        order: [['createdAt', 'DESC']],
        transaction,
      });

    return {
      products: products.map((product) => ({
        id: product.id,
        name: product.name,
        description: product.description,
        slug: product.slug,
        price: Number(product.price),
        currency: product.currency,
        isAvailable: product.isAvailable,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
