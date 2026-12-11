import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateSignatureRequestDto } from "@/types/signature";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseCreateSignatureRequestMutationProps {
  organizationId: string;
}

export const useCreateSignatureRequestMutation = ({
  organizationId,
}: UseCreateSignatureRequestMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: CreateSignatureRequestDto) => {
      const response = await axios.post(
        `/organizations/${organizationId}/signature-requests`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-requests"],
      });
      toast.success(t("signing.sender.dialogs.toasts.requestCreated"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          t("signing.sender.dialogs.toasts.requestCreateError")
      );
    },
  });
};

