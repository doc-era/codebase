import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { AssignRolesDto } from "@/types/approval-workflows";

interface UseAssignRolesMutationProps {
  organizationId: string;
  memberId: string;
}

export const useAssignRolesMutation = ({
  organizationId,
  memberId,
}: UseAssignRolesMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: AssignRolesDto) => {
      const response = await axios.post(
        `/organizations/${organizationId}/members/${memberId}/roles`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "members",
          memberId,
          "roles",
        ],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "roles"],
      });
      toast.success("Cargos atribuídos com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Erro ao atribuir cargos");
    },
  });
};
