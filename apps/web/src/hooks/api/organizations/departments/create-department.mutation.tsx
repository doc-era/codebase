import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateDepartmentData, Department } from "@/types/department";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";

interface UseCreateDepartmentMutationProps {
  organizationId: string;
}

export const useCreateDepartmentMutation = ({
  organizationId,
}: UseCreateDepartmentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: CreateDepartmentData) => {
      const response = await axios.post<Department>(
        `/organizations/${organizationId}/departments`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["departments", "list", organizationId],
      });
      toast.success("Departamento criado com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao criar departamento"
      );
    },
  });
};
