import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { Subscription } from "@/types/subscription";

interface ActivateSubscriptionParams {
  organizationId: string;
  paymentMethodId: string;
}

interface ActivateSubscriptionResponse {
  subscription: Subscription;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- stripe subscription response type
  stripeSubscription: any;
}

export function useActivateSubscriptionMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      organizationId,
      paymentMethodId,
    }: ActivateSubscriptionParams) => {
      const response = await axios.post<ActivateSubscriptionResponse>(
        `/organizations/${organizationId}/subscription/activate`,
        { paymentMethodId }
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
