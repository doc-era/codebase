"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";

interface DeleteShopeeCredentialsResponse {
  success: boolean;
  message: string;
}

export function useDeleteShopeeCredentials() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      id: string
    ): Promise<DeleteShopeeCredentialsResponse> => {
      const response = await axios.delete(`/shopee/credentials/${id}`);
      return response.data;
    },
    onSuccess: () => {
      toast.success("Credenciais do Shopee removidas com sucesso!");
      // Invalidate any related queries
      queryClient.invalidateQueries({ queryKey: ["shopee-credentials"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as {
        response?: { status?: number; data?: { message?: string } };
      };
      const message =
        axiosError.response?.data?.message ||
        "Erro ao remover credenciais do Shopee";

      if (axiosError.response?.status === 404) {
        toast.error("Credenciais não encontradas");
      } else if (axiosError.response?.status === 401) {
        toast.error("Sessão expirada. Faça login novamente");
      } else {
        toast.error(message);
      }
    },
  });
}
