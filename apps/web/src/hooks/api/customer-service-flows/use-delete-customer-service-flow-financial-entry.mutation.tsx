import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface UseDeleteCustomerServiceFlowFinancialEntryMutationProps {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
}

export const useDeleteCustomerServiceFlowFinancialEntryMutation = ({
  organizationId,
  customerId,
  customerServiceFlowId,
}: UseDeleteCustomerServiceFlowFinancialEntryMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (entryId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/${customerId}/service-flows/${customerServiceFlowId}/financial-entries/${entryId}`
      );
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
      toast.success("Lançamento excluído");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao excluir lançamento"
      );
    },
  });
};
