import { IUseCase } from '../../../../shared/useCases/use_case.interface';
import { RequestUseCase } from '../request.useCase';
import { GetShopOfferListQuery } from './query';
import { Injectable } from '@nestjs/common';

// Types based on Shopee API documentation
type Banner = {
  fileName: string;
  imageUrl: string;
  imageSize: number;
  imageWidth: number;
  imageHeight: number;
};

type BannerInfo = {
  count: number;
  banners: Banner[];
};

type ShopOfferV2 = {
  commissionRate: string;
  imageUrl: string;
  offerLink: string;
  originalLink: string;
  shopId: number;
  shopName: string;
  ratingStar: string;
  shopType: number[];
  remainingBudget: number;
  periodStartTime: number;
  periodEndTime: number;
  sellerCommCoveRatio: string;
  bannerInfo: BannerInfo;
};

type PageInfo = {
  page: number;
  limit: number;
  hasNextPage: boolean;
};

type ShopOfferListResponse = {
  shofferV2: {
    nodes: ShopOfferV2[];
    pageInfo: PageInfo;
  };
};

// Shop Type constants based on documentation
export const SHOP_TYPE = {
  OFFICIAL_SHOP: 1, // Filter mall shop
  PREFERRED_SHOP: 2, // Filter preferred (Star) shop
  PREFERRED_PLUS_SHOP: 4, // Filter preferred (Star+) shop
} as const;

// Sort Type constants based on documentation
export const SORT_TYPE = {
  LATEST_DESC: 1, // Sort by last update time
  HIGHEST_COMMISSION_DESC: 2, // Sort by commission rate from high to low
  POPULAR_SHOP_DESC: 3, // Sort by Popular shop from high to low
} as const;

// Remaining Budget constants based on documentation
export const REMAINING_BUDGET = {
  UNLIMITED: 0,
  VERY_LOW: 1,
  LOW: 2,
  NORMAL: 3,
} as const;

type Params = {
  shopId?: number;
  keyword?: string;
  shopType?: number[];
  isKeySeller?: boolean;
  sortType: number;
  sellerCommCoveRatio?: string;
  page: number;
  limit: number;
  userId: string;
};

@Injectable()
export class GetShopOfferListUseCase
  implements IUseCase<Params, ShopOfferListResponse>
{
  constructor(
    private readonly requestUseCase: RequestUseCase<ShopOfferListResponse>,
  ) {}

  async execute(params: Params): Promise<ShopOfferListResponse> {
    const response = await this.requestUseCase.execute({
      query: GetShopOfferListQuery(params),
      userId: params.userId,
    });

    return response.data;
  }
}
