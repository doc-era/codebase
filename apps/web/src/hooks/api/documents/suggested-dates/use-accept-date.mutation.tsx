import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { LIST_DOCUMENT_DATES_QUERY_KEY } from "../dates/use-list-document-dates.query";
import { PENDING_DATES_COUNT_QUERY_KEY } from "./use-pending-dates-count.query";
import { SUGGESTED_DATES_QUERY_KEY } from "./use-suggested-dates.query";

interface AcceptDateParams {
  organizationId: string;
  suggestedDateId: string;
  customLabel?: string;
}

interface AcceptDateResponse {
  suggestedDateId: string;
  documentDateId: string;
  acceptedAt: string;
}

interface ErrorResponse {
  message?: string;
}

export function useAcceptDateMutation() {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    AcceptDateResponse,
    AxiosError<ErrorResponse>,
    AcceptDateParams
  >({
    mutationFn: async ({ organizationId, suggestedDateId, customLabel }) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/suggested-dates/${suggestedDateId}/accept`,
        customLabel ? { customLabel } : {}
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      toast.success("Data aceita com sucesso");

      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ["organizations", variables.organizationId, "documents"],
      });
      queryClient.invalidateQueries({
        queryKey: [SUGGESTED_DATES_QUERY_KEY],
      });
      queryClient.invalidateQueries({
        queryKey: [LIST_DOCUMENT_DATES_QUERY_KEY],
      });
      queryClient.invalidateQueries({
        queryKey: [PENDING_DATES_COUNT_QUERY_KEY],
      });
    },
    onError: (error: AxiosError<ErrorResponse>) => {
      const message =
        error.response?.data?.message || "Erro ao aceitar data sugerida";
      toast.error(message);
    },
  });
}
