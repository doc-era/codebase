"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { useAxios } from "../useAxios";
import { UpdateDocumentData } from "@/types/document";

export function useUpdateDocumentMutation({
  organizationId,
}: {
  organizationId: string;
}) {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async ({
      documentId,
      ...data
    }: UpdateDocumentData & { documentId: string }) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/documents/${documentId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success(t("documents.toasts.updateSuccess"));
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders", "tree"],
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.toasts.updateError")
      );
    },
  });
}
