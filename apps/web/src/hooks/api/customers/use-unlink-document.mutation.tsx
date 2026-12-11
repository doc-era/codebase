import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UseUnlinkDocumentMutationProps {
  organizationId: string;
  customerId: string;
}

export const useUnlinkDocumentMutation = ({
  organizationId,
  customerId,
}: UseUnlinkDocumentMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (documentId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/${customerId}/documents/${documentId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId, customerId, "documents"],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId, customerId],
      });
      toast.success(t("customers.documents.toast.unlinked"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.documents.toast.unlinkError")
      );
    },
  });
};

