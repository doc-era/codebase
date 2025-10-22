import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import {
  SuggestedDocumentDate,
  SuggestedDateStatus,
} from "@/types/suggested-date";

interface UseSuggestedDatesQueryProps {
  organizationId: string;
  documentId: string;
  status?: SuggestedDateStatus;
  enabled?: boolean;
}

export const SUGGESTED_DATES_QUERY_KEY = "suggested-dates";

export const buildSuggestedDatesQueryKey = (
  organizationId: string,
  documentId: string,
  status?: SuggestedDateStatus
) => {
  return [
    SUGGESTED_DATES_QUERY_KEY,
    "organizations",
    organizationId,
    "documents",
    documentId,
    "suggested-dates",
    { status },
  ];
};

export const useSuggestedDatesQuery = ({
  organizationId,
  documentId,
  status,
  enabled = true,
}: UseSuggestedDatesQueryProps) => {
  const axios = useAxios();

  return useQuery<SuggestedDocumentDate[]>({
    queryKey: buildSuggestedDatesQueryKey(organizationId, documentId, status),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (status) {
        params.append("status", status);
      }

      const url = `/organizations/${organizationId}/documents/${documentId}/suggested-dates${params.toString() ? `?${params.toString()}` : ""}`;
      const response = await axios.get(url);
      return response.data;
    },
    enabled: enabled && !!organizationId && !!documentId,
  });
};
