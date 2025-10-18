import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { Subscription } from "@/types/subscription";

interface UpdateSubscriptionProductsParams {
  organizationId: string;
  productIdsToAdd?: string[];
  productIdsToRemove?: string[];
}

interface UpdateSubscriptionProductsResponse {
  subscription: Subscription;
}

export function useUpdateSubscriptionProductsMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      organizationId,
      productIdsToAdd,
      productIdsToRemove,
    }: UpdateSubscriptionProductsParams) => {
      const response = await axios.patch<UpdateSubscriptionProductsResponse>(
        `/organizations/${organizationId}/subscription/products`,
        {
          productIdsToAdd,
          productIdsToRemove,
        }
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      // Invalidate subscription queries
      queryClient.invalidateQueries({
        queryKey: ["organizations", variables.organizationId, "subscription"],
      });
    },
  });
}
