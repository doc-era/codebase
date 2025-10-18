import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { Product } from "@/types/product";

export const useGetProductQuery = (id: string, enabled: boolean = true) => {
  const axios = useAdminAxios();

  return useQuery<{ product: Product }, Error>({
    queryKey: ["admin", "products", id],
    queryFn: async () => {
      const response = await axios.get(`/admin/products/${id}`);
      return response.data;
    },
    enabled: enabled && !!id,
  });
};
