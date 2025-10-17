import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";

type UpdatePermissionsData = {
  permissionSetId: string;
  permissionIds: string[];
};

export const useUpdatePermissionSetPermissionsMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdatePermissionsData>({
    mutationFn: async ({ permissionSetId, permissionIds }) => {
      await axios.put(`/admin/permission-sets/${permissionSetId}/permissions`, {
        permissionIds,
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "permission-sets", variables.permissionSetId],
      });
      toast.success("Permissões atualizadas com sucesso!");
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || "Erro ao atualizar permissões"
      );
    },
  });
};
