"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { useAxios } from "../../useAxios";
import { buildListDocumentDatesQueryKey } from "./use-list-document-dates.query";

interface DeleteDocumentDateParams {
  dateId: string;
}

export function useDeleteDocumentDateMutation({
  organizationId,
  documentId,
}: {
  organizationId: string;
  documentId: string;
}) {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation<
    void,
    AxiosError<{ message?: string }>,
    DeleteDocumentDateParams
  >({
    mutationFn: async ({ dateId }) => {
      await axios.delete(
        `/organizations/${organizationId}/documents/${documentId}/dates/${dateId}`
      );
    },
    onSuccess: () => {
      toast.success(t("documents.dates.toasts.deleteSuccess"));
      // Invalidate only the dates query for this specific document
      queryClient.invalidateQueries({
        queryKey: buildListDocumentDatesQueryKey(organizationId, documentId),
      });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || t("documents.dates.toasts.deleteError"));
    },
  });
}
