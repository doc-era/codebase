import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { ApproveStepDto } from "../../../../types/approval-workflows";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { AxiosError } from "axios";

type ApproveStepParams = {
  orgId: string;
  workflowId: string;
  stepId: string;
  data?: ApproveStepDto;
};

type ApproveStepResponse = {
  id: string;
  action: string;
  step: {
    id: string;
    status: string;
  };
  workflow: {
    id: string;
    status: string;
    currentStepOrder: number;
  };
};

export const useApproveStepMutation = () => {
  const axios = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation<ApproveStepResponse, AxiosError<{ message?: string }>, ApproveStepParams>({
    mutationFn: async ({ orgId, workflowId, stepId, data = {} }) => {
      const response = await axios.post(
        `/organizations/${orgId}/approval-workflows/${workflowId}/steps/${stepId}/approve`,
        data
      );
      return response.data;
    },
    onSuccess: (_, { orgId }) => {
      // Invalidate all workflow-related queries
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "approval-workflows"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "documents"],
      });
      toast.success(t("workflows.approvals.toasts.approveSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error?.response?.data?.message || t("workflows.approvals.toasts.approveError"));
    },
  });
};
