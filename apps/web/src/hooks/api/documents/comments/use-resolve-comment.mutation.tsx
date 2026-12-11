"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { DocumentComment } from "@/types/comment";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface ResolveCommentParams {
  organizationId: string;
  commentId: string;
  documentId: string; // For invalidation
}

export function useResolveCommentMutation() {
  const api = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: ResolveCommentParams) => {
      const { organizationId, commentId } = params;

      const response = await api.post<DocumentComment>(
        `/organizations/${organizationId}/comments/${commentId}/resolve`
      );

      return response.data;
    },
    onSuccess: (data, variables) => {
      toast.success(t("documents.comments.toasts.resolveSuccess"));

      // Invalidate comments list
      queryClient.invalidateQueries({
        queryKey: ["comments", variables.organizationId, variables.documentId],
      });

      // Invalidate replies (they should also be marked as resolved)
      queryClient.invalidateQueries({
        queryKey: [
          "comment-replies",
          variables.organizationId,
          variables.commentId,
        ],
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error?.response?.data?.message ||
          t("documents.comments.toasts.resolveError")
      );
    },
  });
}
