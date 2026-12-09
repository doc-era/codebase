import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { ImportantDate } from "@/types/dashboard";

export function useImportantDatesQuery({
  organizationId,
  type,
  limit = 10,
  startDate,
  endDate,
  enabled = true,
}: {
  organizationId: string;
  type?: "upcoming" | "overdue" | "all";
  limit?: number;
  startDate?: string;
  endDate?: string;
  /** False when the member lacks dates.view, so the query never fires. */
  enabled?: boolean;
}) {
  const axios = useAxios();

  return useQuery<{ dates: ImportantDate[] }>({
    queryKey: [
      "dashboard",
      "dates",
      organizationId,
      type,
      limit,
      startDate,
      endDate,
    ],
    queryFn: async () => {
      const { data } = await axios.get(
        `/organizations/${organizationId}/documents/dashboard/dates`,
        {
          params: {
            ...(type && { type }),
            limit,
            ...(startDate && { startDate }),
            ...(endDate && { endDate }),
          },
        }
      );
      return data;
    },
    enabled,
  });
}
