import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type CreateCustomerServiceFlowStepDocumentData = {
  serviceFlowStepDocumentId: string;
  documentId: string;
  versionId: string;
};

interface UseCreateCustomerServiceFlowStepDocumentMutationProps {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
  stepId: string;
}

export type CustomerServiceFlowStepDocument = {
  id: string;
  customerServiceFlowStepId: string;
  serviceFlowStepDocumentId: string;
  documentId: string;
  versionId: string;
  createdAt: string;
  updatedAt: string;
};

export const useCreateCustomerServiceFlowStepDocumentMutation = ({
  organizationId,
  customerId,
  customerServiceFlowId,
  stepId,
}: UseCreateCustomerServiceFlowStepDocumentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<
    CustomerServiceFlowStepDocument,
    Error,
    CreateCustomerServiceFlowStepDocumentData
  >({
    mutationFn: async (data: CreateCustomerServiceFlowStepDocumentData) => {
      const response = await axios.post<CustomerServiceFlowStepDocument>(
        `/organizations/${organizationId}/customers/${customerId}/service-flows/${customerServiceFlowId}/steps/${stepId}/documents`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "customer-service-flow",
          organizationId,
          customerId,
          customerServiceFlowId,
        ],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "customer-service-flows",
          "list",
          organizationId,
          customerId,
        ],
      });
      toast.success("Documento vinculado com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao vincular documento"
      );
    },
  });
};

