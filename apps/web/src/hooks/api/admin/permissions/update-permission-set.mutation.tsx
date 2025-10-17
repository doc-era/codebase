import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";

type UpdatePermissionSetData = {
  id: string;
  name?: string;
  description?: string;
  isActive?: boolean;
};

export const useUpdatePermissionSetMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdatePermissionSetData>({
    mutationFn: async ({ id, ...data }) => {
      await axios.patch(`/admin/permission-sets/${id}`, data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "permission-sets"] });
      queryClient.invalidateQueries({
        queryKey: ["admin", "permission-sets", variables.id],
      });
      toast.success("Conjunto atualizado com sucesso!");
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || "Erro ao atualizar conjunto"
      );
    },
  });
};
