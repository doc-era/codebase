import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateSignatureBatchDto } from "@/types/signature";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseCreateSignatureBatchMutationProps {
  organizationId: string;
}

export const useCreateSignatureBatchMutation = ({
  organizationId,
}: UseCreateSignatureBatchMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: CreateSignatureBatchDto) => {
      const response = await axios.post(
        `/organizations/${organizationId}/signature-batches`,
        data
      );
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-requests"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-batches"],
      });
      toast.success(
        t("signing.sender.dialogs.toasts.batchCreated", {
          count: data.signatureRequests.length,
        })
      );
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          t("signing.sender.dialogs.toasts.batchCreateError")
      );
    },
  });
};

