import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import type { CustomerServiceFlowFinancialEntry } from "./use-customer-service-flow-financial-entries.query";

type CreateFinancialEntryData = {
  type: "revenue" | "cost";
  amount: number;
  currency: string;
  entryDate: string;
  description?: string;
  reference?: string;
};

interface UseCreateCustomerServiceFlowFinancialEntryMutationProps {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
}

export const useCreateCustomerServiceFlowFinancialEntryMutation = ({
  organizationId,
  customerId,
  customerServiceFlowId,
}: UseCreateCustomerServiceFlowFinancialEntryMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<
    CustomerServiceFlowFinancialEntry,
    Error,
    CreateFinancialEntryData
  >({
    mutationFn: async (data: CreateFinancialEntryData) => {
      const response = await axios.post<CustomerServiceFlowFinancialEntry>(
        `/organizations/${organizationId}/customers/${customerId}/service-flows/${customerServiceFlowId}/financial-entries`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "customer-service-flow-financial-entries",
          organizationId,
          customerId,
          customerServiceFlowId,
        ],
      });
      toast.success(t("customers.customerFlows.toast.entryAdded"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.customerFlows.toast.entryAddError")
      );
    },
  });
};
