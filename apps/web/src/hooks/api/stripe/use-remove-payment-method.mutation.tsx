import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { RemovePaymentMethodResponse } from "@/types/payment-method";

interface RemovePaymentMethodParams {
  organizationId: string;
  paymentMethodId: string;
}

export function useRemovePaymentMethodMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      organizationId,
      paymentMethodId,
    }: RemovePaymentMethodParams) => {
      const response = await axios.delete<RemovePaymentMethodResponse>(
        `/organizations/${organizationId}/subscription/payment-methods/${paymentMethodId}`
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      // Invalidate payment methods queries
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          variables.organizationId,
          "payment-methods",
        ],
      });
    },
  });
}

