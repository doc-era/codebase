import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import type { AxiosError } from "axios";
import {
  ApprovalWorkflow,
  InitiateApprovalWorkflowDto,
} from "../../../../types/approval-workflows";

type InitiateWorkflowParams = {
  orgId: string;
  documentId: string;
  data: InitiateApprovalWorkflowDto;
};

export const useInitiateWorkflowMutation = () => {
  const axios = useAxios();
  const t = useTranslations();
  const queryClient = useQueryClient();

  return useMutation<ApprovalWorkflow, AxiosError<{ message?: string }>, InitiateWorkflowParams>({
    mutationFn: async ({ orgId, documentId, data }) => {
      const response = await axios.post(
        `/organizations/${orgId}/documents/${documentId}/approval-workflows`,
        data
      );
      return response.data;
    },
    onSuccess: (_, { orgId, documentId }) => {
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          orgId,
          "documents",
          documentId,
          "approval-workflows",
        ],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "approval-workflows", "pending"],
      });
      toast.success(t("workflows.approvals.toasts.initiateSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error?.response?.data?.message || t("workflows.approvals.toasts.initiateError"));
    },
  });
};
