import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import { PolicyValidationResult } from "@/types/approval-workflows";

interface UseValidatePolicyMutationProps {
  organizationId: string;
  policyId: string;
}

export const useValidatePolicyMutation = ({
  organizationId,
  policyId,
}: UseValidatePolicyMutationProps) => {
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async () => {
      const response = await axios.post<PolicyValidationResult>(
        `/organizations/${organizationId}/approval-policies/${policyId}/validate`
      );
      return response.data;
    },
    onSuccess: (data) => {
      if (data.isValid) {
        toast.success(t("workflows.policies.toasts.validateSuccess"));
      } else {
        toast.warning(t("workflows.policies.toasts.validateWarnings", { count: data.warnings.length }));
      }
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("workflows.policies.toasts.validateError"));
    },
  });
};
