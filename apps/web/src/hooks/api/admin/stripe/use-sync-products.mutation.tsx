import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";

interface SyncProductsResponse {
  success: boolean;
  message: string;
  productsCreated: number;
  productsUpdated: number;
  productsTotal: number;
}

export function useSyncProductsMutation() {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const response = await axios.post<SyncProductsResponse>(
        "/admin/stripe/products/sync",
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate products queries to refresh the list
      queryClient.invalidateQueries({
        queryKey: ["admin", "products"],
      });
    },
  });
}
