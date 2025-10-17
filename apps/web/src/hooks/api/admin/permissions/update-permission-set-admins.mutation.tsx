import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";

type UpdateAdminsData = {
  permissionSetId: string;
  adminIds: string[];
};

export const useUpdatePermissionSetAdminsMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdateAdminsData>({
    mutationFn: async ({ permissionSetId, adminIds }) => {
      await axios.put(`/admin/permission-sets/${permissionSetId}/admins`, {
        adminIds,
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "permission-sets", variables.permissionSetId],
      });
      toast.success("Administradores atualizados com sucesso!");
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || "Erro ao atualizar administradores"
      );
    },
  });
};
