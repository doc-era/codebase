"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { useAxios } from "../../useAxios";
import { buildListDocumentDatesQueryKey } from "./use-list-document-dates.query";

interface CreateDocumentDateParams {
  label: string;
  date: string;
}

interface CreateDocumentDateResponse {
  id: string;
  documentId: string;
  label: string;
  date: string;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: string;
}

export function useCreateDocumentDateMutation({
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
    CreateDocumentDateResponse,
    AxiosError<{ message?: string }>,
    CreateDocumentDateParams
  >({
    mutationFn: async (data) => {
      const response = await axios.post(
        `/organizations/${organizationId}/documents/${documentId}/dates`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success(t("documents.dates.toasts.createSuccess"));
      // Invalidate only the dates query for this specific document
      queryClient.invalidateQueries({
        queryKey: buildListDocumentDatesQueryKey(organizationId, documentId),
      });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || t("documents.dates.toasts.createError"));
    },
  });
}
