import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import {
  CreateApprovalPolicyDto,
  ApprovalPolicy,
} from "@/types/approval-workflows";

interface UseCreateApprovalPolicyMutationProps {
  organizationId: string;
}

export const useCreateApprovalPolicyMutation = ({
  organizationId,
}: UseCreateApprovalPolicyMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: CreateApprovalPolicyDto) => {
      const response = await axios.post<ApprovalPolicy>(
        `/organizations/${organizationId}/approval-policies`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "approval-policies"],
      });
      toast.success(t("workflows.policies.toasts.createSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("workflows.policies.toasts.createError")
      );
    },
  });
};
