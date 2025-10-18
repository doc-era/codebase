import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { ListProductsResponse } from "@/types/product";

type ProductsQueryParams = {
  page?: number;
  limit?: number;
  search?: string;
  isAvailable?: boolean;
};

export const useListProductsQuery = (params: ProductsQueryParams = {}) => {
  const axios = useAdminAxios();

  return useQuery<ListProductsResponse, Error>({
    queryKey: ["admin", "products", "list", params],
    queryFn: async () => {
      const response = await axios.get("/admin/products", { params });
      return response.data;
    },
  });
};
