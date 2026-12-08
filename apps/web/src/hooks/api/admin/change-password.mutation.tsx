import { useMutation } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";
import { toast } from "sonner";
import { adminLogout } from "@/lib/session";

type ChangeAdminPasswordData = {
  currentPassword: string;
  newPassword: string;
};

type ChangeAdminPasswordResponse = {
  message: string;
};

export const useChangeAdminPasswordMutation = () => {
  const axios = useAdminAxios();

  return useMutation<
    ChangeAdminPasswordResponse,
    Error,
    ChangeAdminPasswordData
  >({
    mutationFn: async (data: ChangeAdminPasswordData) => {
      const response = await axios.patch("/admin/auth/change-password", data);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success(
        data.message || "Senha alterada com sucesso. Faça login novamente."
      );

      // Clear auth data and redirect to login since password change invalidates token
      setTimeout(() => adminLogout(), 1500);
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Erro ao alterar senha";
      toast.error(message);
    },
  });
};
