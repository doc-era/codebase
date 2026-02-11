import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";
import type { CustomerServiceFlowFinancialEntry } from "./use-customer-service-flow-financial-entries.query";

type UpdateFinancialEntryData = {
  type?: "revenue" | "cost";
  amount?: number;
  currency?: string;
  entryDate?: string;
  description?: string;
  reference?: string;
};

interface UseUpdateCustomerServiceFlowFinancialEntryMutationProps {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
}

export const useUpdateCustomerServiceFlowFinancialEntryMutation = ({
  organizationId,
  customerId,
  customerServiceFlowId,
}: UseUpdateCustomerServiceFlowFinancialEntryMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<
    CustomerServiceFlowFinancialEntry,
    Error,
    { entryId: string; data: UpdateFinancialEntryData }
  >({
    mutationFn: async ({
      entryId,
      data,
    }: {
      entryId: string;
      data: UpdateFinancialEntryData;
    }) => {
      const response = await axios.patch<CustomerServiceFlowFinancialEntry>(
        `/organizations/${organizationId}/customers/${customerId}/service-flows/${customerServiceFlowId}/financial-entries/${entryId}`,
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
      toast.success("Lançamento atualizado");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao atualizar lançamento"
      );
    },
  });
};
