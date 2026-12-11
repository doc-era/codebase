"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { useAxios } from "../../useAxios";

interface DeleteDateNotificationResponse {
  success: boolean;
}

export function useDeleteDateNotificationMutation({
  organizationId,
  documentId,
  dateId,
  notificationId,
}: {
  organizationId: string;
  documentId: string;
  dateId: string;
  notificationId: string;
}) {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation<
    DeleteDateNotificationResponse,
    AxiosError<{ message?: string }>,
    void
  >({
    mutationFn: async () => {
      const response = await axios.delete(
        `/organizations/${organizationId}/documents/${documentId}/dates/${dateId}/notifications/${notificationId}`
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success(t("documents.dates.toasts.notificationDeleteSuccess"));
      queryClient.invalidateQueries({
        queryKey: ["date-notifications", organizationId, documentId, dateId],
      });
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || t("documents.dates.toasts.notificationDeleteError")
      );
    },
  });
}
