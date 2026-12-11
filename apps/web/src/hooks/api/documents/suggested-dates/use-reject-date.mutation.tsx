import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { PENDING_DATES_COUNT_QUERY_KEY } from "./use-pending-dates-count.query";
import { LIST_DOCUMENT_DATES_QUERY_KEY } from "../dates/use-list-document-dates.query";
import { SUGGESTED_DATES_QUERY_KEY } from "./use-suggested-dates.query";

interface RejectDateParams {
  organizationId: string;
  suggestedDateId: string;
  reason?: string;
}

interface RejectDateResponse {
  suggestedDateId: string;
  status: string;
}

interface ErrorResponse {
  message?: string;
}

export function useRejectDateMutation() {
  const axios = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation<
    RejectDateResponse,
    AxiosError<ErrorResponse>,
    RejectDateParams
  >({
    mutationFn: async ({ organizationId, suggestedDateId, reason }) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/suggested-dates/${suggestedDateId}/reject`,
        reason ? { reason } : {}
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      toast.success(t("documents.dates.toasts.rejectSuccess"));

      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["organizations", variables.organizationId, "documents"],
      });
      queryClient.invalidateQueries({
        queryKey: [SUGGESTED_DATES_QUERY_KEY],
      });
      queryClient.invalidateQueries({
        queryKey: [PENDING_DATES_COUNT_QUERY_KEY],
      });
      queryClient.invalidateQueries({
        queryKey: [LIST_DOCUMENT_DATES_QUERY_KEY],
      });
    },
    onError: (error: AxiosError<ErrorResponse>) => {
      const message =
        error.response?.data?.message || t("documents.dates.toasts.rejectError");
      toast.error(message);
    },
  });
}
