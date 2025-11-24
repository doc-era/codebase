import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface UseReorderServiceFlowStepsMutationProps {
  organizationId: string;
  serviceFlowId: string;
}

export const useReorderServiceFlowStepsMutation = ({
  organizationId,
  serviceFlowId,
}: UseReorderServiceFlowStepsMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, { stepIds: string[] }>({
    mutationFn: async (data: { stepIds: string[] }) => {
      await axios.put(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/reorder`,
        data
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      toast.success("Passos reordenados com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao reordenar passos"
      );
    },
  });
};

