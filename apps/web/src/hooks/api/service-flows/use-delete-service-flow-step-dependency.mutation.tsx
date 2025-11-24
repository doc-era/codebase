import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface UseDeleteServiceFlowStepDependencyMutationProps {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
}

export const useDeleteServiceFlowStepDependencyMutation = ({
  organizationId,
  serviceFlowId,
  stepId,
}: UseDeleteServiceFlowStepDependencyMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (dependencyId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${stepId}/dependencies/${dependencyId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      toast.success("Dependência removida com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao remover dependência"
      );
    },
  });
};

