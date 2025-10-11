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
import { ProductFile } from '../../../database/models/product-file.model';
import { StorageFile } from '../../../database/models/storage-file.model';

export type GetProductByIdUseCaseParams = {
  productId: string;
  userId: string;
};

export type GetProductByIdUseCaseResponse = {
  id: string;
  shopeeItemId: string;
  shopeeShopId: string;
  productName: string;
  priceMin: number;
  priceMax: number;
  productLink?: string;
  shopeeMetadata: Record<string, any>;
  files: {
    id: string;
    url: string;
    isPrimary: boolean;
    fileOrder: number;
    originalFilename?: string;
    mimeType: string;
    size: number;
  }[];
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetProductByIdUseCase
  implements
    IUseCase<GetProductByIdUseCaseParams, GetProductByIdUseCaseResponse>
{
  private readonly logger = new Logger(GetProductByIdUseCase.name);

  constructor(
    @InjectModel(Product)
    private readonly productModel: typeof Product,
    private readonly sequelize: Sequelize,
  ) {}

  async execute({
    productId,
    userId,
  }: GetProductByIdUseCaseParams): Promise<GetProductByIdUseCaseResponse> {
    try {
      this.logger.log(`Getting product ${productId} for user ${userId}`);

      const product = await this.productModel.findOne({
        where: { id: productId },
        include: [
          {
            model: ProductFile,
            as: 'productFiles',
            include: [
              {
                model: StorageFile,
                as: 'file',
                attributes: [
                  'id',
                  'url',
                  'originalFilename',
                  'mimeType',
                  'size',
                ],
              },
            ],
            order: [['fileOrder', 'ASC']],
          },
        ],
        attributes: [
          'id',
          'userId',
          'shopeeItemId',
          'shopeeShopId',
          'productName',
          'priceMin',
          'priceMax',
          'productLink',
          'shopeeMetadata',
          'createdAt',
          'updatedAt',
        ],
      });

      if (!product) {
        throw new NotFoundException('Product not found');
      }

      // Verify product belongs to user
      if (product.userId !== userId) {
        throw new ForbiddenException('Access denied to this product');
      }

      const files = product.productFiles.map((productFile) => ({
        id: productFile.file.id,
        url: productFile.file.url,
        isPrimary: productFile.isPrimary,
        fileOrder: productFile.fileOrder,
        originalFilename: productFile.file.originalFilename,
        mimeType: productFile.file.mimeType,
        size: productFile.file.size,
      }));

      this.logger.log(`Found product ${productId} with ${files.length} files`);

      return {
        id: product.id,
        shopeeItemId: product.shopeeItemId,
        shopeeShopId: product.shopeeShopId,
        productName: product.productName,
        priceMin: product.priceMin,
        priceMax: product.priceMax,
        productLink: product.productLink,
        shopeeMetadata: product.shopeeMetadata,
        files,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get product ${productId} for user ${userId}: ${error.message}`,
      );
      throw error;
    }
  }
}
