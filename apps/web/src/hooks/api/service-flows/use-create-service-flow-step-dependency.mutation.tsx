import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type CreateServiceFlowStepDependencyData = {
  dependsOnStepId: string;
};

type ServiceFlowStepDependency = {
  id: string;
  stepId: string;
  dependsOnStepId: string;
  createdAt: string;
};

interface UseCreateServiceFlowStepDependencyMutationProps {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
}

export const useCreateServiceFlowStepDependencyMutation = ({
  organizationId,
  serviceFlowId,
  stepId,
}: UseCreateServiceFlowStepDependencyMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<
    ServiceFlowStepDependency,
    Error,
    CreateServiceFlowStepDependencyData
  >({
    mutationFn: async (data: CreateServiceFlowStepDependencyData) => {
      const response = await axios.post<ServiceFlowStepDependency>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${stepId}/dependencies`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      toast.success("Dependência criada com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao criar dependência"
      );
    },
  });
};
