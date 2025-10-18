import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { DashboardCharts } from "@/types/dashboard";

export function useDashboardChartsQuery({
  organizationId,
}: {
  organizationId: string;
}) {
  const axios = useAxios();

  return useQuery<DashboardCharts>({
    queryKey: ["dashboard", "charts", organizationId],
    queryFn: async () => {
      const { data } = await axios.get(
        `/organizations/${organizationId}/documents/dashboard/charts`
      );
      return data;
    },
  });
}
