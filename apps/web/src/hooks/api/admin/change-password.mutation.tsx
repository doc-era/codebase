import { useMutation } from "@tanstack/react-query";
import { useAdminAxios } from "../useAdminAxios";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type ChangeAdminPasswordData = {
  currentPassword: string;
  newPassword: string;
};

type ChangeAdminPasswordResponse = {
  message: string;
};

export const useChangeAdminPasswordMutation = () => {
  const axios = useAdminAxios();
  const router = useRouter();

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
      setTimeout(() => {
        if (typeof window !== "undefined") {
          localStorage.removeItem("adminToken");
          localStorage.removeItem("admin");
          router.push("/admin/login");
        }
      }, 1500);
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Erro ao alterar senha";
      toast.error(message);
    },
  });
};
