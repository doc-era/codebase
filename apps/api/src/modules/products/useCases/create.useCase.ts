import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { GetProductOfferListUseCase } from '../../shopee/useCases/getProductOfferList/useCase';
import { DownloadAndUploadImageUseCase } from '../../storage/useCases/downloadAndUploadImage.useCase';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { Product } from '../../../database/models/product.model';
import { ProductFile } from '../../../database/models/product-file.model';

type Params = {
  userId: string;
  shopeeUrl: string;
};

type Response = {
  id: string;
  shopeeItemId: string;
  productName: string;
  priceMin: number;
  priceMax: number;
  files: {
    id: string;
    url: string;
    isPrimary: boolean;
    fileOrder: number;
  }[];
  createdAt: Date;
};

@Injectable()
export class CreateProductUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CreateProductUseCase.name);

  constructor(
    @InjectModel(Product)
    private readonly productModel: typeof Product,
    @InjectModel(ProductFile)
    private readonly productFileModel: typeof ProductFile,
    private readonly getProductOfferListUseCase: GetProductOfferListUseCase,
    private readonly downloadAndUploadImageUseCase: DownloadAndUploadImageUseCase,
    private readonly sequelize: Sequelize,
  ) {}

  async execute({ userId, shopeeUrl }: Params): Promise<Response> {
    return this.sequelize.transaction(async (transaction) => {
      try {
        // 1. Extract itemId from Shopee URL
        const itemId = this.extractItemIdFromUrl(shopeeUrl);
        this.logger.log(`Extracted itemId: ${itemId} from URL: ${shopeeUrl}`);

        // 2. Call GetProductOfferListUseCase to get product data
        const shopeeResponse = await this.getProductOfferListUseCase.execute({
          itemId,
          userId,
          sortType: 1,
          page: 1,
          limit: 1,
        });

        if (
          !shopeeResponse ||
          !shopeeResponse.data ||
          !shopeeResponse.data.productOfferV2 ||
          !shopeeResponse.data.productOfferV2.nodes ||
          shopeeResponse.data.productOfferV2.nodes.length === 0
        ) {
          throw new BadRequestException('No product data found from Shopee');
        }

        const productData = shopeeResponse.data.productOfferV2.nodes[0];
        this.logger.log(
          `Retrieved product data from Shopee: ${productData.productName}`,
        );

        // 3. Check if product already exists for this user
        const existingProduct = await this.productModel.findOne({
          where: {
            userId,
            shopeeItemId: itemId,
          },
          transaction,
        });

        if (existingProduct) {
          throw new BadRequestException('Product already exists for this user');
        }

        // 4. Create Product record with Shopee data
        const product = await this.productModel.create(
          {
            userId,
            shopeeItemId: itemId,
            shopeeShopId: productData.shopId.toString(),
            productName: productData.productName,
            priceMin: parseFloat(productData.priceMin),
            priceMax: parseFloat(productData.priceMax),
            productLink: productData.productLink,
            shopeeMetadata: shopeeResponse,
          },
          { transaction },
        );

        this.logger.log(`Created product: ${product.id}`);

        // 5. Download images from imageUrl in Shopee response
        const imageUrls = this.extractImageUrls(productData);
        const productFiles = [];

        for (let i = 0; i < imageUrls.length; i++) {
          const imageUrl = imageUrls[i];
          try {
            this.logger.log(
              `Downloading image ${i + 1}/${imageUrls.length}: ${imageUrl}`,
            );

            const storageFile =
              await this.downloadAndUploadImageUseCase.execute({
                imageUrl,
                folder: 'products',
                userId,
                originalFilename: `product-${itemId}-${i + 1}.jpg`,
                transaction,
              });

            // 6. Create ProductFile records linking product to files
            const productFile = await this.productFileModel.create(
              {
                productId: product.id,
                fileId: storageFile.id,
                fileOrder: i,
                isPrimary: i === 0, // First image is primary
              },
              { transaction },
            );

            productFiles.push({
              id: storageFile.id,
              url: storageFile.url,
              isPrimary: productFile.isPrimary,
              fileOrder: productFile.fileOrder,
            });

            this.logger.log(`Created product file: ${productFile.id}`);
          } catch (error) {
            this.logger.warn(
              `Failed to download image ${imageUrl}: ${error.message}`,
            );
            // Continue with other images, don't fail the entire operation
          }
        }

        this.logger.log(
          `Successfully created product with ${productFiles.length} images`,
        );

        return {
          id: product.id,
          shopeeItemId: product.shopeeItemId,
          productName: product.productName,
          priceMin: product.priceMin,
          priceMax: product.priceMax,
          files: productFiles,
          createdAt: product.createdAt,
        };
      } catch (error) {
        this.logger.error(`Failed to create product: ${error.message}`);
        throw error;
      }
    });
  }

  /**
   * Extracts image URLs from Shopee product data
   */
  private extractImageUrls(productData: any): string[] {
    const imageUrls: string[] = [];

    try {
      // Extract from imageUrl field in ProductOfferV2
      if (productData.imageUrl) {
        imageUrls.push(productData.imageUrl);
      }

      this.logger.log(
        `Extracted ${imageUrls.length} image URLs from product data`,
      );
      return imageUrls;
    } catch (error) {
      this.logger.warn(`Failed to extract image URLs: ${error.message}`);
      return [];
    }
  }

  /**
   * Extracts the itemId from a Shopee product URL
   *
   * Supports two URL patterns:
   * 1. .../i.[shopid].[itemid] - e.g., /product-name-i.874603044.23511983921
   * 2. .../item/.[itemid] - e.g., /product-name/item/23511983921
   *
   * @param shopeeUrl - The Shopee product URL
   * @returns The itemId as a string
   * @throws Error if the URL is invalid or itemId cannot be extracted
   *
   * @example
   * extractItemIdFromUrl("https://shopee.com.br/Massageador-El%C3%A9trico-Alta-Frequ%C3%AAncia-Profissional-Muscular-Massagem-i.874603044.23511983921")
   * // Returns: "23511983921"
   *
   * @example
   * extractItemIdFromUrl("https://shopee.com.br/product-name/item/23511983921")
   * // Returns: "23511983921"
   */
  private extractItemIdFromUrl(shopeeUrl: string): string {
    try {
      // Validate URL format
      const url = new URL(shopeeUrl);

      // Check if it's a Shopee URL
      if (!url.hostname.includes('shopee')) {
        throw new Error('Invalid Shopee URL');
      }

      const pathname = url.pathname;

      // Pattern 1: Look for /i.[shopid].[itemid] pattern
      const iPatternMatch = pathname.match(/\/i\.\d+\.(\d+)$/);
      if (iPatternMatch) {
        const itemId = iPatternMatch[1];
        if (/^\d+$/.test(itemId)) {
          return itemId;
        }
      }

      // Pattern 2: Look for /item/.[itemid] pattern
      const itemPatternMatch = pathname.match(/\/item\/(\d+)$/);
      if (itemPatternMatch) {
        const itemId = itemPatternMatch[1];
        if (/^\d+$/.test(itemId)) {
          return itemId;
        }
      }

      // If no pattern matches, try to find any long numerical string at the end
      const fallbackMatch = pathname.match(/(\d{10,})$/);
      if (fallbackMatch) {
        const itemId = fallbackMatch[1];
        if (/^\d+$/.test(itemId)) {
          return itemId;
        }
      }

      throw new BadRequestException(
        'Could not extract itemId from Shopee URL. Expected patterns: /i.[shopid].[itemid] or /item/[itemid]',
      );
    } catch (error) {
      if (error instanceof TypeError) {
        throw new Error('Invalid URL format');
      }
      throw error;
    }
  }
}
