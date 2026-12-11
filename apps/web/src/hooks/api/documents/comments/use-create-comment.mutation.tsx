"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { DocumentComment } from "@/types/comment";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

import { PdfAnnotation } from "@/types/comment";

interface CreateCommentParams {
  organizationId: string;
  documentId: string;
  content: string;
  documentVersionId?: string;
  parentCommentId?: string;
  annotation?: Omit<PdfAnnotation, "color">;
}

export function useCreateCommentMutation() {
  const api = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: CreateCommentParams) => {
      const { organizationId, documentId, ...body } = params;

      const response = await api.post<DocumentComment>(
        `/organizations/${organizationId}/documents/${documentId}/comments`,
        body
      );

      return response.data;
    },
    onSuccess: (data, variables) => {
      toast.success(t("documents.comments.toasts.createSuccess"));

      // Invalidate comments list
      queryClient.invalidateQueries({
        queryKey: ["comments", variables.organizationId, variables.documentId],
      });

      // Invalidate document details (to update comment count)
      queryClient.invalidateQueries({
        queryKey: ["document", variables.organizationId, variables.documentId],
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error?.response?.data?.message ||
          t("documents.comments.toasts.createError")
      );
    },
  });
}
