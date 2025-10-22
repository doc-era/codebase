"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { useAxios } from "../../useAxios";
import { buildListDocumentDatesQueryKey } from "./use-list-document-dates.query";

interface UpdateDocumentDateParams {
  dateId: string;
  label?: string;
  date?: string;
}

interface UpdateDocumentDateResponse {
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

export function useUpdateDocumentDateMutation({
  organizationId,
  documentId,
}: {
  organizationId: string;
  documentId: string;
}) {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<
    UpdateDocumentDateResponse,
    AxiosError<{ message?: string }>,
    UpdateDocumentDateParams
  >({
    mutationFn: async ({ dateId, ...data }) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/documents/${documentId}/dates/${dateId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success("Data atualizada com sucesso");
      // Invalidate only the dates query for this specific document
      queryClient.invalidateQueries({
        queryKey: buildListDocumentDatesQueryKey(organizationId, documentId),
      });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Erro ao atualizar data");
    },
  });
}
