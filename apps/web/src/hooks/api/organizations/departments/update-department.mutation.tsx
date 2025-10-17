import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UpdateDepartmentData, Department } from "@/types/department";
import { toast } from "sonner";
import { useAxios } from "../../useAxios";
import { AxiosError } from "axios";

interface UseUpdateDepartmentMutationProps {
  organizationId: string;
  departmentId: string;
}

export const useUpdateDepartmentMutation = ({
  organizationId,
  departmentId,
}: UseUpdateDepartmentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: UpdateDepartmentData) => {
      const response = await axios.patch<Department>(
        `/organizations/${organizationId}/departments/${departmentId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["departments", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["departments", "get", organizationId, departmentId],
      });
      toast.success("Departamento atualizado com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao atualizar departamento"
      );
    },
  });
};
