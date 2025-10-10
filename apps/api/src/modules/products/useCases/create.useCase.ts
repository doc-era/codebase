import { BadRequestException, Injectable } from '@nestjs/common';
import { GetProductOfferListUseCase } from '../../shopee/useCases/getProductOfferList/useCase';
import { IUseCase } from '../../../shared/useCases/use_case.interface';

type Params = {
  userId: string;
  shopeeUrl: string;
};

type Response = {
  itemId: string;
  productData: any;
  shopeeResponse: any;
};

@Injectable()
export class CreateProductUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly getProductOfferListUseCase: GetProductOfferListUseCase,
  ) {}

  async execute({ userId, shopeeUrl }: Params): Promise<Response> {
    const itemId = this.extractItemIdFromUrl(shopeeUrl);

    const shopeeResponse = await this.getProductOfferListUseCase.execute({
      itemId,
      userId,
      sortType: 1,
      page: 1,
      limit: 1,
    });

    // TODO: Implement product creation logic
    // const productData = await this.getProductOfferListUseCase.execute({ itemId, userId });

    return {
      itemId,
      productData: null, // Placeholder
      shopeeResponse,
    };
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
