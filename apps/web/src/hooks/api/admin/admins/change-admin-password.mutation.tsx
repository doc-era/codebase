import { useMutation } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

type ChangePasswordData = {
  adminId: string;
  newPassword: string;
  confirmPassword: string;
};

export const useChangeAdminPasswordMutation = () => {
  const axios = useAdminAxios();

  return useMutation<void, Error, ChangePasswordData>({
    mutationFn: async ({ adminId, newPassword, confirmPassword }) => {
      await axios.post(`/admin/admins/${adminId}/change-password`, {
        newPassword,
        confirmPassword,
      });
    },
    onSuccess: () => {
      toast.success("Senha alterada com sucesso!");
    },
    onError: (error: unknown) => {
      toast.error(
        (error as AxiosError<{ message: string }>)?.response?.data?.message ||
          "Erro ao alterar senha"
      );
    },
  });
};
