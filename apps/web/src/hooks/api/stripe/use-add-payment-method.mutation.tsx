import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { AddPaymentMethodResponse } from "@/types/payment-method";

interface AddPaymentMethodParams {
  organizationId: string;
  paymentMethodId: string;
  setAsDefault?: boolean;
}

export function useAddPaymentMethodMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      organizationId,
      paymentMethodId,
      setAsDefault,
    }: AddPaymentMethodParams) => {
      const response = await axios.post<AddPaymentMethodResponse>(
        `/organizations/${organizationId}/subscription/payment-methods`,
        { paymentMethodId, setAsDefault }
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

