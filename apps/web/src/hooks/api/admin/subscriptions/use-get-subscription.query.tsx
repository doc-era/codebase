import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { Subscription } from "@/types/subscription";

export function useGetSubscriptionQuery(subscriptionId?: string) {
  const adminAxios = useAdminAxios();

  return useQuery({
    queryKey: ["admin", "subscriptions", "detail", subscriptionId],
    queryFn: async () => {
      const { data } = await adminAxios.get<Subscription>(
        `/admin/subscriptions/${subscriptionId}`
      );
      return data;
    },
    enabled: !!subscriptionId,
  });
}
