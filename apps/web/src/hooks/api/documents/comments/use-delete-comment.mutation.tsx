"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface DeleteCommentParams {
  organizationId: string;
  commentId: string;
  documentId: string; // For invalidation
  parentCommentId?: string | null; // For invalidation if it's a reply
}

export function useDeleteCommentMutation() {
  const api = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: DeleteCommentParams) => {
      const { organizationId, commentId } = params;

      await api.delete(
        `/organizations/${organizationId}/comments/${commentId}`
      );
    },
    onSuccess: (_, variables) => {
      toast.success("Comentário deletado com sucesso!");

      // Invalidate comments list
      queryClient.invalidateQueries({
        queryKey: ["comments", variables.organizationId, variables.documentId],
      });

      // Invalidate replies if deleting a reply
      if (variables.parentCommentId) {
        queryClient.invalidateQueries({
          queryKey: [
            "comment-replies",
            variables.organizationId,
            variables.parentCommentId,
          ],
        });
      }

      // Invalidate document details (to update comment count)
      queryClient.invalidateQueries({
        queryKey: ["document", variables.organizationId, variables.documentId],
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error?.response?.data?.message ||
          "Erro ao deletar comentário. Tente novamente."
      );
    },
  });
}
