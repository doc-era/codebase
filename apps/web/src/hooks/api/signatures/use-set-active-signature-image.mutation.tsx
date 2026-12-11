import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

type SetActiveSignatureImageParams = {
  orgId: string;
  memberId: string;
  signatureImageId: string;
};

export const useSetActiveSignatureImageMutation = () => {
  const axios = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: SetActiveSignatureImageParams) => {
      const response = await axios.patch(
        `/organizations/${params.orgId}/members/${params.memberId}/signature-images/${params.signatureImageId}/set-active`
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          "member-signature-images",
          variables.orgId,
          variables.memberId,
        ],
      });
      toast.success(t("signing.sender.dialogs.toasts.imageActivated"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("signing.sender.dialogs.toasts.imageActivateError"));
    },
  });
};
