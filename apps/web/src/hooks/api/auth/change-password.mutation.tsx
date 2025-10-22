import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type ChangePasswordData = {
  currentPassword: string;
  newPassword: string;
};

type ChangePasswordResponse = {
  message: string;
};

export const useChangePasswordMutation = () => {
  const axios = useAxios();
  const router = useRouter();

  return useMutation<ChangePasswordResponse, Error, ChangePasswordData>({
    mutationFn: async (data: ChangePasswordData) => {
      const response = await axios.patch("/auth/change-password", data);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success(
        data.message || "Senha alterada com sucesso. Faça login novamente."
      );

      // Clear auth data and redirect to login since password change invalidates token
      setTimeout(() => {
        if (typeof window !== "undefined") {
          localStorage.removeItem("accessToken");
          localStorage.removeItem("user");
          localStorage.removeItem("organizations");
          localStorage.removeItem("currentOrganization");
          router.push("/auth/login");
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
