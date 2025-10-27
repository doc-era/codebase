"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { CommentRepliesResponse } from "@/types/comment";

interface CommentRepliesParams {
  organizationId: string;
  commentId: string;
  enabled?: boolean;
}

export function useCommentRepliesQuery(params: CommentRepliesParams) {
  const api = useAxios();
  const { organizationId, commentId, enabled = true } = params;

  return useQuery({
    queryKey: ["comment-replies", organizationId, commentId],
    queryFn: async () => {
      const response = await api.get<CommentRepliesResponse>(
        `/organizations/${organizationId}/comments/${commentId}/replies`
      );

      return response.data;
    },
    enabled: enabled && !!organizationId && !!commentId,
  });
}
