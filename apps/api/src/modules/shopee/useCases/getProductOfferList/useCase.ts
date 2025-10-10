import { IUseCase } from '../../../../shared/useCases/use_case.interface';
import { RequestUseCase } from '../request.useCase';
import { GetProductOfferListQuery } from './query';
import { Injectable } from '@nestjs/common';

// Types based on Shopee API documentation for Product Offer List
type ProductOfferV2 = {
  itemId: number;
  commissionRate: string;
  sellerCommCoveRatio: string;
  shopeeCommCoveRatio: string;
  commission: string;
  appCommRate: string;
  appComm: string;
  webCommRate: string;
  webComm: string;
  price: string;
  sales: number;
  priceMin: string;
  priceMax: string;
  productionTime: number;
  ratingStar: string;
  priceNumber: number;
  imageUrl: string;
  productName: string;
  shopId: number;
  shopName: string;
  shopType: number[];
  productLink: string;
  offerLink: string;
  periodStartTime: number;
  periodEndTime: number;
};

type PageInfo = {
  page: number;
  limit: number;
  numberOfPage: number;
  hasNextPage: boolean;
};

export type ProductOfferListResponse = {
  productOfferV2: {
    nodes: ProductOfferV2[];
    pageInfo: PageInfo;
  };
};

// Shop Type constants based on documentation
export const SHOP_TYPE = {
  OFFICIAL: 1, // Official stores / Shopee Mall
  PREFERRED: 2, // Preferred sellers
  OFFICIAL_PRODUCT: 3, // Product offers from official stores / Shopee key sellers
  PREFERRED_PRODUCT: 4, // Product offers from preferred sellers
  PREFERRED_PLUS: 4, // Preferred plus sellers
  PREFERRED_PLUS_PRODUCT: 5, // Product offers from preferred plus sellers
} as const;

// Sort Type constants based on documentation
export const SORT_TYPE = {
  LATEST: 1, // Sort by latest
  COMMISSION: 2, // Sort by commission
  POPULAR: 3, // Sort by popular
} as const;

type Params = {
  shopId?: number;
  keyword?: string;
  shopType?: number[];
  isKeySeller?: boolean;
  sortType: number;
  sellerCommCoveRatio?: string;
  itemId?: string;
  page: number;
  limit: number;
  userId: string;
};

@Injectable()
export class GetProductOfferListUseCase
  implements IUseCase<Params, { data: ProductOfferListResponse; errors: any }>
{
  constructor(
    private readonly requestUseCase: RequestUseCase<ProductOfferListResponse>,
  ) {}

  async execute(
    params: Params,
  ): Promise<{ data: ProductOfferListResponse; errors: any }> {
    const response = await this.requestUseCase.execute({
      query: GetProductOfferListQuery(params),
      userId: params.userId,
    });

    return { data: response.data, errors: response.errors };
  }
}
