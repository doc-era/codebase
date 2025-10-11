import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { Product } from '../../../database/models/product.model';

export type UpdateProductUseCaseParams = {
  productId: string;
  userId: string;
  productName: string;
};

export type UpdateProductUseCaseResponse = {
  id: string;
  shopeeItemId: string;
  productName: string;
  priceMin: number;
  priceMax: number;
  updatedAt: Date;
};

@Injectable()
export class UpdateProductUseCase
  implements IUseCase<UpdateProductUseCaseParams, UpdateProductUseCaseResponse>
{
  private readonly logger = new Logger(UpdateProductUseCase.name);

  constructor(
    @InjectModel(Product)
    private readonly productModel: typeof Product,
    private readonly sequelize: Sequelize,
  ) {}

  async execute({
    productId,
    userId,
    productName,
  }: UpdateProductUseCaseParams): Promise<UpdateProductUseCaseResponse> {
    return this.sequelize.transaction(async (transaction) => {
      try {
        this.logger.log(
          `Updating product ${productId} name for user ${userId}`,
        );

        // Find the product
        const product = await this.productModel.findOne({
          where: { id: productId },
          transaction,
        });

        if (!product) {
          throw new NotFoundException('Product not found');
        }

        // Verify product belongs to user
        if (product.userId !== userId) {
          throw new ForbiddenException('Access denied to this product');
        }

        // Update the product name
        await product.update({ productName }, { transaction });

        this.logger.log(`Product ${productId} name updated successfully`);

        return {
          id: product.id,
          shopeeItemId: product.shopeeItemId,
          productName: product.productName,
          priceMin: product.priceMin,
          priceMax: product.priceMax,
          updatedAt: product.updatedAt,
        };
      } catch (error) {
        this.logger.error(
          `Failed to update product ${productId}: ${error.message}`,
        );
        throw error;
      }
    });
  }
}
