import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { DashboardStats } from "@/types/dashboard";

export function useDashboardStatsQuery({
  organizationId,
  enabled = true,
}: {
  organizationId: string;
  /** False when the member lacks documents.view, so the query never fires. */
  enabled?: boolean;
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
    enabled,
  });
}
