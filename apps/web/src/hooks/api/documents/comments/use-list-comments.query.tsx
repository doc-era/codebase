"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { CommentsListResponse } from "@/types/comment";

interface ListCommentsParams {
  organizationId: string;
  documentId: string;
  documentVersionId?: string;
  isResolved?: boolean;
  page?: number;
  limit?: number;
}

export function useListCommentsQuery(params: ListCommentsParams) {
  const api = useAxios();
  const { organizationId, documentId, ...queryParams } = params;

  return useQuery({
    queryKey: [
      "comments",
      organizationId,
      documentId,
      queryParams.documentVersionId,
      queryParams.isResolved,
      queryParams.page,
      queryParams.limit,
    ],
    queryFn: async () => {
      const response = await api.get<CommentsListResponse>(
        `/organizations/${organizationId}/documents/${documentId}/comments`,
        {
          params: queryParams,
        }
      );

      return response.data;
    },
    enabled: !!organizationId && !!documentId,
  });
}
