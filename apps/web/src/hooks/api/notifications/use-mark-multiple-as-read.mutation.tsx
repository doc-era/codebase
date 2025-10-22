"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface MarkMultipleAsReadParams {
  organizationId: string;
  notificationIds: string[];
}

interface MarkMultipleAsReadResponse {
  updatedCount: number;
}

interface ErrorResponse {
  message?: string;
}

export function useMarkMultipleAsReadMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    MarkMultipleAsReadResponse,
    AxiosError<ErrorResponse>,
    MarkMultipleAsReadParams
  >({
    mutationFn: async ({ organizationId, notificationIds }) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/notifications/mark-read`,
        { notificationIds }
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

      toast.success(
        `${data.updatedCount} notificação(ões) marcada(s) como lida(s)`
      );
    },
    onError: (error) => {
      const message =
        error.response?.data?.message ||
        "Erro ao marcar notificações como lidas";
      toast.error(message);
    },
  });
}
