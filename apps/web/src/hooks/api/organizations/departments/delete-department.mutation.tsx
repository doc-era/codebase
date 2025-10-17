import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";

interface UseDeleteDepartmentMutationProps {
  organizationId: string;
}

export const useDeleteDepartmentMutation = ({
  organizationId,
}: UseDeleteDepartmentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (departmentId: string) => {
      const response = await axios.delete(
        `/organizations/${organizationId}/departments/${departmentId}`
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["departments", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["members", "list", organizationId],
      });
      toast.success("Departamento deletado com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao deletar departamento"
      );
    },
  });
};
