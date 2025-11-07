import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { SetDefaultPaymentMethodResponse } from "@/types/payment-method";

interface SetDefaultPaymentMethodParams {
  organizationId: string;
  paymentMethodId: string;
}

export function useSetDefaultPaymentMethodMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      organizationId,
      paymentMethodId,
    }: SetDefaultPaymentMethodParams) => {
      const response = await axios.put<SetDefaultPaymentMethodResponse>(
        `/organizations/${organizationId}/subscription/payment-methods/${paymentMethodId}/set-default`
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
      // Also invalidate subscription query as it might have changed
      queryClient.invalidateQueries({
        queryKey: ["organizations", variables.organizationId, "subscription"],
      });
    },
  });
}

