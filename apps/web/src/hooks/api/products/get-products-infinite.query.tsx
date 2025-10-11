import { useInfiniteQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { ProductFile } from "./get-product.query";

export type ProductListItem = {
  id: string;
  shopeeItemId: string;
  productName: string;
  priceMin: number;
  priceMax: number;
  productLink?: string;
  createdAt: Date;
  primaryImage?: {
    id: string;
    url: string;
  };
  files: ProductFile[];
};

export type ProductsResponse = {
  products: ProductListItem[];
  total: number;
  page: number;
  limit: number;
};

const DEFAULT_LIMIT = 12;

export function useInfiniteProducts(limit: number = DEFAULT_LIMIT) {
  const axios = useAxios();

  return useInfiniteQuery({
    queryKey: ["products", "infinite", limit],
    queryFn: async ({ pageParam = 1 }): Promise<ProductsResponse> => {
      const response = await axios.get("/products", {
        params: {
          page: pageParam,
          limit,
        },
      });
      return response.data;
    },
    getNextPageParam: (lastPage) => {
      const currentItems = lastPage.page * lastPage.limit;
      const hasMore = currentItems < lastPage.total;
      return hasMore ? lastPage.page + 1 : undefined;
    },
    initialPageParam: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
