"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();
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
        toast.success(t("org.notifications.markedRead", { count: data.updatedCount }));
      } else {
        toast.info(t("org.notifications.noneToMark"));
      }
    },
    onError: (error) => {
      const message =
        error.response?.data?.message || t("org.notifications.markAllError");
      toast.error(message);
    },
  });
}
