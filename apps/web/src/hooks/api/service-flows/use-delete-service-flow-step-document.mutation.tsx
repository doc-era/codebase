import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UseDeleteServiceFlowStepDocumentMutationProps {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
}

export const useDeleteServiceFlowStepDocumentMutation = ({
  organizationId,
  serviceFlowId,
  stepId,
}: UseDeleteServiceFlowStepDocumentMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (documentId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${stepId}/documents/${documentId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "step-documents", organizationId, serviceFlowId, stepId],
      });
      toast.success(t("customers.serviceFlows.toast.docRemoved"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.serviceFlows.toast.docRemoveError")
      );
    },
  });
};

