import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CancelSignatureRequestDto } from "@/types/signature";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseCancelSignatureRequestMutationProps {
  organizationId: string;
  requestId: string;
}

export const useCancelSignatureRequestMutation = ({
  organizationId,
  requestId,
}: UseCancelSignatureRequestMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: CancelSignatureRequestDto) => {
      const response = await axios.post(
        `/organizations/${organizationId}/signature-requests/${requestId}/cancel`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-requests"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-requests", requestId],
      });
      toast.success(t("signing.sender.dialogs.toasts.requestCancelled"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          t("signing.sender.dialogs.toasts.requestCancelError")
      );
    },
  });
};

