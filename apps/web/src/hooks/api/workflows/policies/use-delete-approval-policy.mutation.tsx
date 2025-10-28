import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";

interface UseDeleteApprovalPolicyMutationProps {
  organizationId: string;
}

export const useDeleteApprovalPolicyMutation = ({
  organizationId,
}: UseDeleteApprovalPolicyMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (policyId: string) => {
      const response = await axios.delete(
        `/organizations/${organizationId}/approval-policies/${policyId}`
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "approval-policies"],
      });
      toast.success("Política de aprovação excluída com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao excluir política de aprovação"
      );
    },
  });
};
