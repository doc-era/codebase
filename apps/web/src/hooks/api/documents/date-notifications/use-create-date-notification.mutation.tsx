"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { useAxios } from "../../useAxios";

interface CreateDateNotificationParams {
  notificationValue: number;
  notificationUnit: "hours" | "days" | "months";
}

interface CreateDateNotificationResponse {
  id: string;
  documentDateId: string;
  notificationValue: number;
  notificationUnit: "hours" | "days" | "months";
  createdAt: string;
}

export function useCreateDateNotificationMutation({
  organizationId,
  documentId,
  dateId,
}: {
  organizationId: string;
  documentId: string;
  dateId: string;
}) {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation<
    CreateDateNotificationResponse,
    AxiosError<{ message?: string }>,
    CreateDateNotificationParams
  >({
    mutationFn: async (data) => {
      const response = await axios.post(
        `/organizations/${organizationId}/documents/${documentId}/dates/${dateId}/notifications`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success(t("documents.dates.toasts.notificationCreateSuccess"));
      queryClient.invalidateQueries({
        queryKey: ["date-notifications", organizationId, documentId, dateId],
      });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || t("documents.dates.toasts.notificationCreateError"));
    },
  });
}
