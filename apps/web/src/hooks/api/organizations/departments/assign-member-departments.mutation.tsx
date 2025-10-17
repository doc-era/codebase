import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AssignMemberDepartmentsData } from "@/types/department";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";

interface UseAssignMemberDepartmentsMutationProps {
  organizationId: string;
}

export const useAssignMemberDepartmentsMutation = ({
  organizationId,
}: UseAssignMemberDepartmentsMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async ({
      memberId,
      data,
    }: {
      memberId: string;
      data: AssignMemberDepartmentsData;
    }) => {
      const response = await axios.put(
        `/organizations/${organizationId}/departments/members/${memberId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["members", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["departments", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["departments", "get", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "departments",
          "with-members",
        ],
      });
      toast.success("Departamentos atribuídos com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao atribuir departamentos"
      );
    },
  });
};
