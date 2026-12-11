import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

type CreateServiceFlowStepDocumentData = {
  name: string;
  isRequired?: boolean;
};

type ServiceFlowStepDocument = {
  id: string;
  stepId: string;
  name: string;
  isRequired: boolean;
  createdAt: string;
  updatedAt: string;
};

interface UseCreateServiceFlowStepDocumentMutationProps {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
}

export const useCreateServiceFlowStepDocumentMutation = ({
  organizationId,
  serviceFlowId,
  stepId,
}: UseCreateServiceFlowStepDocumentMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<ServiceFlowStepDocument, Error, CreateServiceFlowStepDocumentData>({
    mutationFn: async (data: CreateServiceFlowStepDocumentData) => {
      const response = await axios.post<ServiceFlowStepDocument>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${stepId}/documents`,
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
      toast.success(t("customers.serviceFlows.toast.docLinked"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.serviceFlows.toast.docLinkError")
      );
    },
  });
};
