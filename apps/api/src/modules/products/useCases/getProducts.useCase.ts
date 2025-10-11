import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { Product } from '../../../database/models/product.model';
import { ProductFile } from '../../../database/models/product-file.model';
import { StorageFile } from '../../../database/models/storage-file.model';

export type GetProductsUseCaseParams = {
  userId: string;
  limit?: number;
  offset?: number;
  orderBy?: 'createdAt' | 'productName' | 'priceMin' | 'priceMax';
  orderDirection?: 'ASC' | 'DESC';
};

export type GetProductsUseCaseResponse = {
  products: {
    id: string;
    shopeeItemId: string;
    productName: string;
    priceMin: number;
    priceMax: number;
    primaryImage?: {
      id: string;
      url: string;
    };
    createdAt: Date;
  }[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
};

@Injectable()
export class GetProductsUseCase
  implements IUseCase<GetProductsUseCaseParams, GetProductsUseCaseResponse>
{
  private readonly logger = new Logger(GetProductsUseCase.name);

  constructor(
    @InjectModel(Product)
    private readonly productModel: typeof Product,
    private readonly sequelize: Sequelize,
  ) {}

  async execute({
    userId,
    limit = 20,
    offset = 0,
    orderBy = 'createdAt',
    orderDirection = 'DESC',
  }: GetProductsUseCaseParams): Promise<GetProductsUseCaseResponse> {
    try {
      this.logger.log(
        `Getting products for user ${userId}, limit: ${limit}, offset: ${offset}`,
      );

      // Get total count
      const total = await this.productModel.count({
        where: { userId },
      });

      // Get products with primary images
      const products = await this.productModel.findAll({
        where: { userId },
        include: [
          {
            model: ProductFile,
            as: 'productFiles',
            where: { isPrimary: true },
            required: false, // LEFT JOIN to include products without images
            include: [
              {
                model: StorageFile,
                as: 'file',
                attributes: ['id', 'url'],
              },
            ],
          },
        ],
        order: [[orderBy, orderDirection]],
        limit,
        offset,
        attributes: [
          'id',
          'shopeeItemId',
          'productName',
          'priceMin',
          'priceMax',
          'createdAt',
        ],
      });

      const formattedProducts = products.map((product) => ({
        id: product.id,
        shopeeItemId: product.shopeeItemId,
        productName: product.productName,
        priceMin: product.priceMin,
        priceMax: product.priceMax,
        primaryImage: product.productFiles?.[0]?.file
          ? {
              id: product.productFiles[0].file.id,
              url: product.productFiles[0].file.url,
            }
          : undefined,
        createdAt: product.createdAt,
      }));

      const hasMore = offset + limit < total;

      this.logger.log(
        `Found ${formattedProducts.length} products (${total} total)`,
      );

      return {
        products: formattedProducts,
        total,
        limit,
        offset,
        hasMore,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get products for user ${userId}: ${error.message}`,
      );
      throw error;
    }
  }
}
