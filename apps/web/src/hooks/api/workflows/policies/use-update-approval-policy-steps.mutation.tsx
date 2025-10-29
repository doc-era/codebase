import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { UpdateApprovalPolicyStepsDto } from "@/types/approval-workflows";

interface UseUpdateApprovalPolicyStepsMutationProps {
  organizationId: string;
  policyId: string;
}

export const useUpdateApprovalPolicyStepsMutation = ({
  organizationId,
  policyId,
}: UseUpdateApprovalPolicyStepsMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: UpdateApprovalPolicyStepsDto) => {
      const response = await axios.put(
        `/organizations/${organizationId}/approval-policies/${policyId}/steps`,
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
      toast.success("Etapas da política atualizadas com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao atualizar etapas da política"
      );
    },
  });
};
