import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { DashboardStats } from "@/types/dashboard";

export function useDashboardStatsQuery({
  organizationId,
}: {
  organizationId: string;
}) {
  const axios = useAxios();

  return useQuery<DashboardStats>({
    queryKey: ["dashboard", "stats", organizationId],
    queryFn: async () => {
      const { data } = await axios.get(
        `/organizations/${organizationId}/documents/dashboard/stats`
      );
      return data;
    },
  });
}
