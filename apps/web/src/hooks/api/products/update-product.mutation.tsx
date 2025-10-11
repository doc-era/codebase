"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";

interface UpdateProductRequest {
  productId: string;
  productName: string;
}

interface UpdateProductResponse {
  id: string;
  shopeeItemId: string;
  productName: string;
  priceMin: number;
  priceMax: number;
  updatedAt: Date;
}

export function useUpdateProduct() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      productId,
      productName,
    }: UpdateProductRequest): Promise<UpdateProductResponse> => {
      const response = await axios.patch(`/products/${productId}`, {
        productName,
      });
      return response.data;
    },
    onSuccess: (data) => {
      toast.success("Produto atualizado com sucesso!");
      // Invalidate product query to refresh data
      queryClient.invalidateQueries({ queryKey: ["product", data.id] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (error: unknown) => {
      const axiosError = error as {
        response?: { status?: number; data?: { message?: string } };
      };

      // Get the error message from the backend
      const message =
        axiosError.response?.data?.message || "Erro ao atualizar produto";

      // Show the backend error message
      toast.error(message);
    },
  });
}
