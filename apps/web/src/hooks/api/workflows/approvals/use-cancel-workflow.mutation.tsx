import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { AxiosError } from "axios";

type CancelWorkflowParams = {
  orgId: string;
  workflowId: string;
};

type CancelWorkflowResponse = {
  id: string;
  status: string;
};

export const useCancelWorkflowMutation = () => {
  const axios = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation<CancelWorkflowResponse, AxiosError<{ message?: string }>, CancelWorkflowParams>({
    mutationFn: async ({ orgId, workflowId }) => {
      const response = await axios.post(
        `/organizations/${orgId}/approval-workflows/${workflowId}/cancel`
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
      toast.success(t("workflows.approvals.toasts.cancelSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error?.response?.data?.message || t("workflows.approvals.toasts.cancelError"));
    },
  });
};
