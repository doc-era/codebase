import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface UseDeleteServiceFlowStepMutationProps {
  organizationId: string;
  serviceFlowId: string;
}

export const useDeleteServiceFlowStepMutation = ({
  organizationId,
  serviceFlowId,
}: UseDeleteServiceFlowStepMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (stepId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${stepId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      toast.success("Passo deletado com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao deletar passo"
      );
    },
  });
};

