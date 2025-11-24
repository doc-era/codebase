import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type CreateServiceFlowStepDependencyData = {
  stepId: string;
  dependsOnStepId: string;
};

type ServiceFlowStepDependency = {
  id: string;
  stepId: string;
  dependsOnStepId: string;
  createdAt: string;
};

interface UseCreateServiceFlowStepDependencyGenericMutationProps {
  organizationId: string;
  serviceFlowId: string;
}

export const useCreateServiceFlowStepDependencyGenericMutation = ({
  organizationId,
  serviceFlowId,
}: UseCreateServiceFlowStepDependencyGenericMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<
    ServiceFlowStepDependency,
    Error,
    CreateServiceFlowStepDependencyData
  >({
    mutationFn: async (data: CreateServiceFlowStepDependencyData) => {
      const response = await axios.post<ServiceFlowStepDependency>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${data.stepId}/dependencies`,
        {
          dependsOnStepId: data.dependsOnStepId,
        }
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

