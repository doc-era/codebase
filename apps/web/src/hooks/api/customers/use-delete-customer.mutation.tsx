import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface UseDeleteCustomerMutationProps {
  organizationId: string;
}

export const useDeleteCustomerMutation = ({
  organizationId,
}: UseDeleteCustomerMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (customerId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/${customerId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", "stats", organizationId],
      });
      toast.success("Cliente excluído com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao excluir cliente"
      );
    },
  });
};
