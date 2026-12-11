"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { DocumentComment } from "@/types/comment";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UpdateCommentParams {
  organizationId: string;
  commentId: string;
  content: string;
  documentId: string; // For invalidation
}

export function useUpdateCommentMutation() {
  const api = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: UpdateCommentParams) => {
      const { organizationId, commentId, content } = params;

      const response = await api.put<DocumentComment>(
        `/organizations/${organizationId}/comments/${commentId}`,
        { content }
      );

      return response.data;
    },
    onSuccess: (data, variables) => {
      toast.success(t("documents.comments.toasts.updateSuccess"));

      // Invalidate comments list
      queryClient.invalidateQueries({
        queryKey: ["comments", variables.organizationId, variables.documentId],
      });

      // Invalidate specific comment replies if updating a reply
      if (data.parentCommentId) {
        queryClient.invalidateQueries({
          queryKey: [
            "comment-replies",
            variables.organizationId,
            data.parentCommentId,
          ],
        });
      }
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error?.response?.data?.message ||
          t("documents.comments.toasts.updateError")
      );
    },
  });
}
