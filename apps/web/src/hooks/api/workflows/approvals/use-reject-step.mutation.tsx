import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { AxiosError } from "axios";
import { RejectStepDto } from "../../../../types/approval-workflows";

type RejectStepParams = {
  orgId: string;
  workflowId: string;
  stepId: string;
  data: RejectStepDto;
};

type RejectStepResponse = {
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

export const useRejectStepMutation = () => {
  const axios = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation<RejectStepResponse, AxiosError<{ message?: string }>, RejectStepParams>({
    mutationFn: async ({ orgId, workflowId, stepId, data }) => {
      const response = await axios.post(
        `/organizations/${orgId}/approval-workflows/${workflowId}/steps/${stepId}/reject`,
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
      toast.success(t("workflows.approvals.toasts.rejectSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error?.response?.data?.message || t("workflows.approvals.toasts.rejectError"));
    },
  });
};
