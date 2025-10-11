"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";

interface CreateProductRequest {
  shopeeUrl: string;
}

interface CreateProductResponse {
  id: string;
  shopeeItemId: string;
  productName: string;
  priceMin: number;
  priceMax: number;
  files: Array<{
    id: string;
    url: string;
    isPrimary: boolean;
    fileOrder: number;
  }>;
  createdAt: string;
}

export function useCreateProduct() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      data: CreateProductRequest
    ): Promise<CreateProductResponse> => {
      const response = await axios.post("/products", data);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success(`Produto adicionado com sucesso! ID: ${data.shopeeItemId}`);
      // Invalidate any related queries
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as {
        response?: { status?: number; data?: { message?: string } };
      };

      // Get the error message from the backend
      const message =
        axiosError.response?.data?.message || "Erro ao adicionar produto";

      // Show the backend error message
      toast.error(message);
    },
  });
}
