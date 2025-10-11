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
import { DeleteFileUseCase } from '../../storage/useCases/deleteFile.useCase';

export type DeleteProductUseCaseParams = {
  productId: string;
  userId: string;
};

export type DeleteProductUseCaseResponse = {
  success: boolean;
  deletedFiles: number;
};

@Injectable()
export class DeleteProductUseCase
  implements IUseCase<DeleteProductUseCaseParams, DeleteProductUseCaseResponse>
{
  private readonly logger = new Logger(DeleteProductUseCase.name);

  constructor(
    @InjectModel(Product)
    private readonly productModel: typeof Product,
    @InjectModel(ProductFile)
    private readonly productFileModel: typeof ProductFile,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    private readonly deleteFileUseCase: DeleteFileUseCase,
    private readonly sequelize: Sequelize,
  ) {}

  async execute({
    productId,
    userId,
  }: DeleteProductUseCaseParams): Promise<DeleteProductUseCaseResponse> {
    return this.sequelize.transaction(async (transaction) => {
      try {
        this.logger.log(`Deleting product ${productId} for user ${userId}`);

        // 1. Find product and verify ownership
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
                  attributes: ['id', 'key', 'url'],
                },
              ],
            },
          ],
          transaction,
        });

        if (!product) {
          throw new NotFoundException('Product not found');
        }

        // Verify product belongs to user
        if (product.userId !== userId) {
          throw new ForbiddenException('Access denied to this product');
        }

        // 2. Delete files from S3 and database
        let deletedFilesCount = 0;
        const storageFileIds: string[] = [];

        for (const productFile of product.productFiles) {
          try {
            // Delete from S3
            await this.deleteFileUseCase.execute({
              key: productFile.file.key,
            });

            // Collect storage file IDs for database deletion
            storageFileIds.push(productFile.file.id);
            deletedFilesCount++;

            this.logger.log(`Deleted file from S3: ${productFile.file.key}`);
          } catch (error) {
            this.logger.warn(
              `Failed to delete file from S3: ${productFile.file.key}, error: ${error.message}`,
            );
            // Continue with other files, don't fail the entire operation
          }
        }

        // 3. Delete ProductFile records (cascade should handle this, but being explicit)
        await this.productFileModel.destroy({
          where: { productId },
          transaction,
        });

        this.logger.log(
          `Deleted ${product.productFiles.length} ProductFile records`,
        );

        // 4. Delete StorageFile records from database
        if (storageFileIds.length > 0) {
          await this.storageFileModel.destroy({
            where: { id: storageFileIds },
            transaction,
          });

          this.logger.log(
            `Deleted ${storageFileIds.length} StorageFile records`,
          );
        }

        // 5. Delete Product record
        await this.productModel.destroy({
          where: { id: productId },
          transaction,
        });

        this.logger.log(
          `Successfully deleted product ${productId} with ${deletedFilesCount} files`,
        );

        return {
          success: true,
          deletedFiles: deletedFilesCount,
        };
      } catch (error) {
        this.logger.error(
          `Failed to delete product ${productId}: ${error.message}`,
        );
        throw error;
      }
    });
  }
}
