"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { useAxios } from "../../useAxios";
import { DocumentDate } from "@/types/document";
import { buildListDocumentDatesQueryKey } from "./use-list-document-dates.query";

interface ResolveDocumentDateParams {
  resolved: boolean;
  resolutionNotes?: string;
}

export function useResolveDocumentDateMutation({
  organizationId,
  documentId,
  dateId,
}: {
  organizationId: string;
  documentId: string;
  dateId: string;
}) {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation<
    DocumentDate,
    AxiosError<{ message?: string }>,
    ResolveDocumentDateParams
  >({
    mutationFn: async (data) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/documents/${documentId}/dates/${dateId}/resolve`,
        data
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      toast.success(
        t(
          variables.resolved
            ? "documents.dates.toasts.resolveSuccessResolved"
            : "documents.dates.toasts.resolveSuccessPending"
        )
      );
      // Invalidate only the dates query for this specific document
      queryClient.invalidateQueries({
        queryKey: buildListDocumentDatesQueryKey(organizationId, documentId),
      });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || t("documents.dates.toasts.resolveError"));
    },
  });
}
