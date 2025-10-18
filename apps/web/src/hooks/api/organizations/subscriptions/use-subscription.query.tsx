import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { Subscription } from "@/types/subscription";

export function useSubscriptionQuery(orgId?: string) {
  const axios = useAxios();
  return useQuery({
    queryKey: ["organizations", orgId, "subscription"],
    queryFn: async () => {
      const response = await axios.get<Subscription>(
        `/organizations/${orgId}/subscription`
      );
      return response.data;
    },
    enabled: !!orgId,
  });
}
