import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";

type UpdateAdminData = {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  isActive?: boolean;
  permissionSetIds?: string[];
};

export const useUpdateAdminMutation = () => {
  const axios = useAdminAxios();
  const queryClient = useQueryClient();

  return useMutation<void, Error, UpdateAdminData>({
    mutationFn: async ({ id, ...data }) => {
      await axios.patch(`/admin/admins/${id}`, data);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "admins"] });
      queryClient.invalidateQueries({
        queryKey: ["admin", "admins", variables.id],
      });
      toast.success("Administrador atualizado com sucesso!");
    },
    onError: (error: any) => {
      toast.error(
        error.response?.data?.message || "Erro ao atualizar administrador"
      );
    },
  });
};
