import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

type UpdateServiceFlowStepDocumentData = {
  name?: string;
  isRequired?: boolean;
};

type ServiceFlowStepDocument = {
  id: string;
  stepId: string;
  name: string;
  isRequired: boolean;
  updatedAt: string;
};

interface UseUpdateServiceFlowStepDocumentMutationProps {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  documentId: string;
}

export const useUpdateServiceFlowStepDocumentMutation = ({
  organizationId,
  serviceFlowId,
  stepId,
  documentId,
}: UseUpdateServiceFlowStepDocumentMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<ServiceFlowStepDocument, Error, UpdateServiceFlowStepDocumentData>({
    mutationFn: async (data: UpdateServiceFlowStepDocumentData) => {
      const response = await axios.put<ServiceFlowStepDocument>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${stepId}/documents/${documentId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "step-documents", organizationId, serviceFlowId, stepId],
      });
      toast.success(t("customers.serviceFlows.toast.docUpdated"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.serviceFlows.toast.docUpdateError")
      );
    },
  });
};

