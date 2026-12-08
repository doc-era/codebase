import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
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

  return useMutation({
    mutationFn: async () => {
      const response = await axios.post<PolicyValidationResult>(
        `/organizations/${organizationId}/approval-policies/${policyId}/validate`
      );
      return response.data;
    },
    onSuccess: (data) => {
      if (data.isValid) {
        toast.success("Fluxo validado com sucesso");
      } else {
        toast.warning(`Fluxo validado com ${data.warnings.length} ${data.warnings.length === 1 ? "aviso" : "avisos"}`);
      }
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Erro ao validar fluxo");
    },
  });
};
