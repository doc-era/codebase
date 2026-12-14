import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
  /** Skip the error toast when the caller shows its own message. */
  silentError?: boolean;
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
  silentError = false,
}: UseCreateCustomerServiceFlowStepDocumentMutationProps) => {
  const t = useTranslations();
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
      toast.success(t("customers.serviceFlows.toast.docLinked"));
    },
    onError: (error: unknown) => {
      if (silentError) return;
      toast.error(stepDocumentLinkErrorMessage(error, t("customers.serviceFlows.toast.docLinkError")));
    },
  });
};

export const stepDocumentLinkErrorMessage = (error: unknown, fallback: string) => {
  const axiosError = error as AxiosError<{ message?: string }>;
  return axiosError.response?.data?.message || fallback;
};
