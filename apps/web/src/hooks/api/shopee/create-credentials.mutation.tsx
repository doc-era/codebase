"use client";

import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";

interface CreateShopeeCredentialsRequest {
  appId: string;
  appSecret: string;
}

interface CreateShopeeCredentialsResponse {
  id: string;
  userId: string;
  appId: string;
  createdAt: string;
}

export function useCreateShopeeCredentials() {
  const axios = useAxios();

  return useMutation({
    mutationFn: async (
      data: CreateShopeeCredentialsRequest
    ): Promise<CreateShopeeCredentialsResponse> => {
      const response = await axios.post("/shopee/credentials", data);
      return response.data;
    },
    onSuccess: () => {
      toast.success("Credenciais do Shopee criadas com sucesso!");
    },
    onError: (error: unknown) => {
      const axiosError = error as {
        response?: { status?: number; data?: { message?: string } };
      };
      const message =
        axiosError.response?.data?.message ||
        "Erro ao criar credenciais do Shopee";

      if (axiosError.response?.status === 409) {
        toast.error("Você já possui credenciais do Shopee configuradas");
      } else if (axiosError.response?.status === 401) {
        toast.error("Sessão expirada. Faça login novamente");
      } else {
        toast.error(message);
      }
    },
  });
}
