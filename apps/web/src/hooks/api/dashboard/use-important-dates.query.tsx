import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { ImportantDate } from "@/types/dashboard";

export function useImportantDatesQuery({
  organizationId,
  type,
  limit = 10,
}: {
  organizationId: string;
  type: "upcoming" | "overdue" | "all";
  limit?: number;
}) {
  const axios = useAxios();

  return useQuery<{ dates: ImportantDate[] }>({
    queryKey: ["dashboard", "dates", organizationId, type, limit],
    queryFn: async () => {
      const { data } = await axios.get(
        `/organizations/${organizationId}/documents/dashboard/dates`,
        { params: { type, limit } }
      );
      return data;
    },
  });
}
