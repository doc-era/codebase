import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { RecentActivity } from "@/types/dashboard";

export function useRecentActivitiesQuery({
  organizationId,
  limit = 10,
  days = 7,
}: {
  organizationId: string;
  limit?: number;
  days?: number;
}) {
  const axios = useAxios();

  return useQuery<{ activities: RecentActivity[] }>({
    queryKey: ["dashboard", "activities", organizationId, limit, days],
    queryFn: async () => {
      const { data } = await axios.get(
        `/organizations/${organizationId}/documents/dashboard/activities`,
        { params: { limit, days } }
      );
      return data;
    },
  });
}
