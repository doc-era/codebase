import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import {
  UpdateApprovalPolicyDto,
  ApprovalPolicy,
} from "@/types/approval-workflows";

interface UseUpdateApprovalPolicyMutationProps {
  organizationId: string;
  policyId: string;
}

export const useUpdateApprovalPolicyMutation = ({
  organizationId,
  policyId,
}: UseUpdateApprovalPolicyMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: UpdateApprovalPolicyDto) => {
      const response = await axios.put<ApprovalPolicy>(
        `/organizations/${organizationId}/approval-policies/${policyId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "approval-policies"],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "approval-policies",
          policyId,
        ],
      });
      toast.success(t("workflows.policies.toasts.updateSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          t("workflows.policies.toasts.updateError")
      );
    },
  });
};
