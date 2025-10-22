"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface MarkAsReadParams {
  organizationId: string;
  notificationId: string;
}

interface MarkAsReadResponse {
  id: string;
  readAt: string;
}

interface ErrorResponse {
  message?: string;
}

export function useMarkAsReadMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    MarkAsReadResponse,
    AxiosError<ErrorResponse>,
    MarkAsReadParams
  >({
    mutationFn: async ({ organizationId, notificationId }) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/notifications/${notificationId}/read`
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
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
    },
    onError: (error) => {
      const message =
        error.response?.data?.message || "Erro ao marcar notificação como lida";
      toast.error(message);
    },
  });
}
