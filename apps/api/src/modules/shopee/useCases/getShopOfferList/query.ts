export const GetShopOfferListQuery = (params: {
  shopId?: number;
  keyword?: string;
  shopType?: number[];
  isKeySeller?: boolean;
  sortType: number;
  sellerCommCoveRatio?: string;
  page: number;
  limit: number;
}) => `{
  shopOfferV2(
    ${params.shopId ? `shopId: ${params.shopId}` : ''}
    ${params.keyword ? `keyword: "${params.keyword}"` : ''}
    ${params.shopType ? `shopType: [${params.shopType.join(',')}]` : ''}
    ${params.isKeySeller !== undefined ? `isKeySeller: ${params.isKeySeller}` : ''}
    sortType: ${params.sortType}
    ${params.sellerCommCoveRatio ? `sellerCommCoveRatio: "${params.sellerCommCoveRatio}"` : ''}
    page: ${params.page}
    limit: ${params.limit}
  ) {
    nodes {
      commissionRate
      imageUrl
      offerLink
      originalLink
      shopId
      shopName
      ratingStar
      shopType
      remainingBudget
      periodStartTime
      periodEndTime
      sellerCommCoveRatio
      bannerInfo {
        count
        banners {
          fileName
          imageUrl
          imageSize
          imageWidth
          imageHeight
        }
      }
    }
    pageInfo {
      page
      limit
      hasNextPage
    }
  }
}`;
