"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface MarkAllAsReadParams {
  organizationId: string;
}

interface MarkAllAsReadResponse {
  updatedCount: number;
}

interface ErrorResponse {
  message?: string;
}

export function useMarkAllAsReadMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    MarkAllAsReadResponse,
    AxiosError<ErrorResponse>,
    MarkAllAsReadParams
  >({
    mutationFn: async ({ organizationId }) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/notifications/mark-all-read`
      );
      return response.data;
    },
    onSuccess: (data, variables) => {
      // Invalidate notifications list
      queryClient.invalidateQueries({
        queryKey: ["organizations", variables.organizationId, "notifications"],
      });

      // Invalidate unread count
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          variables.organizationId,
          "notifications",
          "unread-count",
        ],
      });

      if (data.updatedCount > 0) {
        toast.success(
          `${data.updatedCount} notificação(ões) marcada(s) como lida(s)`
        );
      } else {
        toast.info("Nenhuma notificação não lida para marcar");
      }
    },
    onError: (error) => {
      const message =
        error.response?.data?.message ||
        "Erro ao marcar todas as notificações como lidas";
      toast.error(message);
    },
  });
}
