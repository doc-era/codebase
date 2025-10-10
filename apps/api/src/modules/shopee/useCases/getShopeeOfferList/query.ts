export const GetShopeeOfferListQuery = (params: {
  page: number;
  limit: number;
  sortType: number;
  keyword?: string;
}) => `{
  shopeeOfferV2(
    page: ${params.page}
    limit: ${params.limit}
    sortType: ${params.sortType}
    ${params.keyword ? `keyword: "${params.keyword}"` : ''}
  ) {
    nodes {
      commissionRate
      imageUrl
      offerLink
      originalLink
      offerName
      offerType
      categoryId
      collectionId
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
