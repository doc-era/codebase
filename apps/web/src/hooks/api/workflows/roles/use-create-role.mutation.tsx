import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { CreateRoleDto, OrganizationRole } from "@/types/approval-workflows";

interface UseCreateRoleMutationProps {
  organizationId: string;
}

export const useCreateRoleMutation = ({
  organizationId,
}: UseCreateRoleMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: CreateRoleDto) => {
      const response = await axios.post<OrganizationRole>(
        `/organizations/${organizationId}/roles`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "roles"],
      });
      toast.success("Cargo criado com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Erro ao criar cargo");
    },
  });
};
