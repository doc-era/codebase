import { IUseCase } from '../../../../shared/useCases/use_case.interface';
import { RequestUseCase } from '../request.useCase';
import { GetShopeeOfferListQuery } from './query';
import { Injectable } from '@nestjs/common';

type ShopeeOfferListResponse = {
  shopeeOfferV2: {
    nodes: [
      {
        commissionRate: string;
        imageUrl: string;
        offerLink: string;
        originalLink: string;
        offerName: string;
        offerType: number;
        categoryId: 100001;
        collectionId: null;
        periodStartTime: 1665802800;
        periodEndTime: 32503651199;
      },
    ];
    pageInfo: {
      page: number;
      limit: number;
      hasNextPage: boolean;
    };
  };
};

type Params = {
  keyword?: string;
  page: number;
  limit: number;
  sortType: number;
  userId: string;
};

@Injectable()
export class GetShopeeOfferListUseCase
  implements IUseCase<Params, ShopeeOfferListResponse>
{
  constructor(
    private readonly requestUseCase: RequestUseCase<ShopeeOfferListResponse>,
  ) {}

  async execute(params: Params) {
    const response = await this.requestUseCase.execute({
      query: GetShopeeOfferListQuery(params),
      userId: params.userId,
    });

    return response.data;
  }
}
