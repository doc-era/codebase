import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";

export type SubscriptionAccessReason =
  | "trial"
  | "active"
  | "expired"
  | "canceled"
  | "past_due"
  | "paused";

export interface SubscriptionAccessResponse {
  hasAccess: boolean;
  subscription: {
    status: string;
    canceledAt: string | null;
    currentPeriodEnd: string | null;
    trialEndsAt: string | null;
  };
  /** "expired": the free trial is over; the organization is read-only. */
  reason: SubscriptionAccessReason;
}

export function useSubscriptionAccessQuery(organizationId: string | undefined) {
  const axios = useAxios();

  return useQuery({
    queryKey: ["organizations", organizationId, "subscription", "access"],
    queryFn: async () => {
      if (!organizationId) {
        throw new Error("Organization ID is required");
      }

      const response = await axios.get<SubscriptionAccessResponse>(
        `/organizations/${organizationId}/subscription/access`
      );
      return response.data;
    },
    enabled: !!organizationId,
    refetchInterval: 30000, // Refetch every 30 seconds
    staleTime: 20000, // Consider data stale after 20 seconds
  });
}
