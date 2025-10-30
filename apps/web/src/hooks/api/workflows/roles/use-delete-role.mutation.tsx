import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";

interface UseDeleteRoleMutationProps {
  organizationId: string;
}

export const useDeleteRoleMutation = ({
  organizationId,
}: UseDeleteRoleMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (roleId: string) => {
      const response = await axios.delete(
        `/organizations/${organizationId}/roles/${roleId}`
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "roles"],
      });
      toast.success("Cargo excluído com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Erro ao excluir cargo");
    },
  });
};
