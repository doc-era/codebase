import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type UpdateServiceFlowStepData = {
  name?: string;
  description?: string;
  isActive?: boolean;
};

type ServiceFlowStep = {
  id: string;
  serviceFlowId: string;
  name: string;
  description: string | null;
  lexorank: string;
  isActive: boolean;
  updatedAt: string;
};

interface UseUpdateServiceFlowStepMutationProps {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
}

export const useUpdateServiceFlowStepMutation = ({
  organizationId,
  serviceFlowId,
  stepId,
}: UseUpdateServiceFlowStepMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<ServiceFlowStep, Error, UpdateServiceFlowStepData>({
    mutationFn: async (data: UpdateServiceFlowStepData) => {
      const response = await axios.put<ServiceFlowStep>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${stepId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      toast.success("Passo atualizado com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao atualizar passo"
      );
    },
  });
};

