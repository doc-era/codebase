"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { useAxios } from "../../useAxios";

interface UpdateDateNotificationParams {
  notificationValue?: number;
  notificationUnit?: "hours" | "days" | "months";
}

interface UpdateDateNotificationResponse {
  id: string;
  documentDateId: string;
  notificationValue: number;
  notificationUnit: "hours" | "days" | "months";
  createdAt: string;
}

export function useUpdateDateNotificationMutation({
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

  return useMutation<
    UpdateDateNotificationResponse,
    AxiosError<{ message?: string }>,
    UpdateDateNotificationParams
  >({
    mutationFn: async (data) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/documents/${documentId}/dates/${dateId}/notifications/${notificationId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success("Notificação atualizada com sucesso");
      queryClient.invalidateQueries({
        queryKey: ["date-notifications", organizationId, documentId, dateId],
      });
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || "Erro ao atualizar notificação"
      );
    },
  });
}
