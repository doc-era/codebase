import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type CreateServiceFlowStepData = {
  name: string;
  description?: string;
  isActive?: boolean;
  position?: number;
};

type ServiceFlowStep = {
  id: string;
  serviceFlowId: string;
  name: string;
  description: string | null;
  lexorank: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

interface UseCreateServiceFlowStepMutationProps {
  organizationId: string;
  serviceFlowId: string;
}

export const useCreateServiceFlowStepMutation = ({
  organizationId,
  serviceFlowId,
}: UseCreateServiceFlowStepMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<ServiceFlowStep, Error, CreateServiceFlowStepData>({
    mutationFn: async (data: CreateServiceFlowStepData) => {
      const response = await axios.post<ServiceFlowStep>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      toast.success("Passo criado com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao criar passo"
      );
    },
  });
};

