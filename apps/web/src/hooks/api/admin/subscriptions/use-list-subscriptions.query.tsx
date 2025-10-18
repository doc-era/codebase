import { useQuery } from "@tanstack/react-query";

import { Subscription, ListSubscriptionsParams } from "@/types/subscription";
import { useAdminAxios } from "../../useAdminAxios";

interface ListSubscriptionsResponse {
  data: Subscription[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function useListSubscriptionsQuery(params?: ListSubscriptionsParams) {
  const adminAxios = useAdminAxios();

  return useQuery({
    queryKey: ["admin", "subscriptions", "list", params],
    queryFn: async () => {
      const { data } = await adminAxios.get<ListSubscriptionsResponse>(
        "/admin/subscriptions",
        { params }
      );
      return data;
    },
  });
}
