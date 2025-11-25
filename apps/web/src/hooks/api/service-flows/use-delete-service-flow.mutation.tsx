import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface UseDeleteServiceFlowMutationProps {
  organizationId: string;
}

export const useDeleteServiceFlowMutation = ({
  organizationId,
}: UseDeleteServiceFlowMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (serviceFlowId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "list", organizationId],
      });
      toast.success("Fluxo de serviço deletado com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao deletar fluxo de serviço"
      );
    },
  });
};

