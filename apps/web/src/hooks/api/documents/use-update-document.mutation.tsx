"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
      toast.success("Documento atualizado com sucesso");
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders", "tree"],
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao atualizar documento"
      );
    },
  });
}
