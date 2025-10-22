"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { DocumentDate } from "@/types/document";

interface ListDocumentDatesResponse {
  dates: DocumentDate[];
}

export const LIST_DOCUMENT_DATES_QUERY_KEY = "document-dates";

export const buildListDocumentDatesQueryKey = (
  organizationId: string,
  documentId: string
) => {
  return [LIST_DOCUMENT_DATES_QUERY_KEY, organizationId, documentId];
};

export function useListDocumentDatesQuery({
  organizationId,
  documentId,
  enabled = true,
}: {
  organizationId: string;
  documentId: string;
  enabled?: boolean;
}) {
  const axios = useAxios();

  return useQuery<ListDocumentDatesResponse>({
    queryKey: buildListDocumentDatesQueryKey(organizationId, documentId),
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/documents/${documentId}/dates`
      );
      return response.data;
    },
    enabled,
  });
}
