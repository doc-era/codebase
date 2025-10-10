export const GetProductOfferListQuery = (params: {
  shopId?: number;
  keyword?: string;
  shopType?: number[];
  isKeySeller?: boolean;
  sortType: number;
  sellerCommCoveRatio?: string;
  itemId?: string;
  page: number;
  limit: number;
}) => `{
  productOfferV2(
    ${params.shopId ? `shopId: ${params.shopId}` : ''}
    ${params.keyword ? `keyword: "${params.keyword}"` : ''}
    ${params.shopType ? `shopType: [${params.shopType.join(',')}]` : ''}
    ${params.isKeySeller !== undefined ? `isKeySeller: ${params.isKeySeller}` : ''}
    ${params.itemId ? `itemId: ${params.itemId}` : ''}
    sortType: ${params.sortType}
    ${params.sellerCommCoveRatio ? `sellerCommCoveRatio: "${params.sellerCommCoveRatio}"` : ''}
    page: ${params.page}
    limit: ${params.limit}
  ) {
    nodes {
      itemId
      commissionRate
      sellerCommissionRate
      shopeeCommissionRate
      commission
      sales
      priceMax
      priceMin
      productCatIds
      ratingStar
      imageUrl
      productName
      shopId
      shopName
      shopType
      productLink
      offerLink
      periodStartTime
      periodEndTime
    }
    pageInfo {
      page
      limit
      hasNextPage
    }
  }
}`;
