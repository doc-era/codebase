import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

type DeleteSignatureImageParams = {
  orgId: string;
  memberId: string;
  signatureImageId: string;
};

export const useDeleteSignatureImageMutation = () => {
  const axios = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: DeleteSignatureImageParams) => {
      await axios.delete(
        `/organizations/${params.orgId}/members/${params.memberId}/signature-images/${params.signatureImageId}`
      );
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          "member-signature-images",
          variables.orgId,
          variables.memberId,
        ],
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("signing.sender.dialogs.toasts.imageDeleteError")
      );
    },
  });
};
