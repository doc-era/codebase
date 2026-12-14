import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();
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
      toast.success(t("customers.serviceFlows.toast.stepCreated"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.serviceFlows.toast.stepCreateError")
      );
    },
  });
};

