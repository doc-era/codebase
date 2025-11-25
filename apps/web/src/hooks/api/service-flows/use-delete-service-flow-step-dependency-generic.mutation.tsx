import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type DeleteServiceFlowStepDependencyData = {
  stepId: string;
  dependencyId: string;
};

interface UseDeleteServiceFlowStepDependencyGenericMutationProps {
  organizationId: string;
  serviceFlowId: string;
}

export const useDeleteServiceFlowStepDependencyGenericMutation = ({
  organizationId,
  serviceFlowId,
}: UseDeleteServiceFlowStepDependencyGenericMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<
    void,
    Error,
    DeleteServiceFlowStepDependencyData
  >({
    mutationFn: async (data: DeleteServiceFlowStepDependencyData) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${data.stepId}/dependencies/${data.dependencyId}`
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

