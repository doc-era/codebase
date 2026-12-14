import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

type CreateCustomerServiceFlowData = {
  serviceFlowId: string;
  name?: string;
};

interface UseCreateCustomerServiceFlowMutationProps {
  organizationId: string;
  customerId: string;
}

export type CustomerServiceFlow = {
  id: string;
  customerId: string;
  serviceFlowId: string;
  name: string;
  currentStepId: string | null;
  folderId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export const useCreateCustomerServiceFlowMutation = ({
  organizationId,
  customerId,
}: UseCreateCustomerServiceFlowMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<CustomerServiceFlow, Error, CreateCustomerServiceFlowData>({
    mutationFn: async (data: CreateCustomerServiceFlowData) => {
      const response = await axios.post<CustomerServiceFlow>(
        `/organizations/${organizationId}/customers/${customerId}/service-flows`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customer-service-flows", "list", organizationId, customerId],
      });
      toast.success(t("customers.customerFlows.toast.created"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.customerFlows.toast.createError")
      );
    },
  });
};

