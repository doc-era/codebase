import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { PendingDatesCountResponse } from "@/types/suggested-date";

interface UsePendingDatesCountQueryProps {
  organizationId: string;
  documentId: string;
  enabled?: boolean;
}

export const PENDING_DATES_COUNT_QUERY_KEY = "pending-dates-count";

export const buildPendingDatesCountQueryKey = (
  organizationId: string,
  documentId: string
) => {
  return [
    PENDING_DATES_COUNT_QUERY_KEY,
    organizationId,
    "documents",
    documentId,
    "suggested-dates",
    "pending-count",
  ];
};

export const usePendingDatesCountQuery = ({
  organizationId,
  documentId,
  enabled = true,
}: UsePendingDatesCountQueryProps) => {
  const axios = useAxios();

  return useQuery<PendingDatesCountResponse>({
    queryKey: buildPendingDatesCountQueryKey(organizationId, documentId),
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/documents/${documentId}/suggested-dates/pending-count`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!documentId,
    refetchInterval: 30000, // Poll every 30 seconds
  });
};
