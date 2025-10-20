import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { Subscription } from "@/types/subscription";

interface CancelSubscriptionParams {
  organizationId: string;
}

interface CancelSubscriptionResponse {
  subscription: Subscription;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- stripe subscription response type
  stripeSubscription: any;
}

export function useCancelSubscriptionMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ organizationId }: CancelSubscriptionParams) => {
      const response = await axios.post<CancelSubscriptionResponse>(
        `/organizations/${organizationId}/subscription/cancel`
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      // Invalidate subscription queries to refetch updated data
      queryClient.invalidateQueries({
        queryKey: ["organizations", variables.organizationId, "subscription"],
      });
    },
  });
}
