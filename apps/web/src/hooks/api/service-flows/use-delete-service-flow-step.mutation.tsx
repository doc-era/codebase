import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UseDeleteServiceFlowStepMutationProps {
  organizationId: string;
  serviceFlowId: string;
}

export const useDeleteServiceFlowStepMutation = ({
  organizationId,
  serviceFlowId,
}: UseDeleteServiceFlowStepMutationProps) => {
  const t = useTranslations();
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
      toast.success(t("customers.serviceFlows.toast.stepDeleted"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.serviceFlows.toast.stepDeleteError")
      );
    },
  });
};

