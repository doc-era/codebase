"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();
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

      toast.success(t("org.notifications.markedRead", { count: data.updatedCount }));
    },
    onError: (error) => {
      const message =
        error.response?.data?.message || t("org.notifications.markManyError");
      toast.error(message);
    },
  });
}
