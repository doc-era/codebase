import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { CustomerServiceFlowDetail } from "./use-customer-service-flow.query";

interface UseAdvanceCustomerServiceFlowStepMutationProps {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
}

export const useAdvanceCustomerServiceFlowStepMutation = ({
  organizationId,
  customerId,
  customerServiceFlowId,
}: UseAdvanceCustomerServiceFlowStepMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<CustomerServiceFlowDetail, Error, void>({
    mutationFn: async () => {
      const response = await axios.post<CustomerServiceFlowDetail>(
        `/organizations/${organizationId}/customers/${customerId}/service-flows/${customerServiceFlowId}/advance`
      );
      return response.data;
    },
    onSuccess: (data) => {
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
      if (data.currentStepId) {
        toast.success("Step finalizado. Avançando para o próximo step.");
      } else {
        toast.success("Parabéns! Todos os steps foram concluídos.");
      }
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao avançar para o próximo step"
      );
    },
  });
};

