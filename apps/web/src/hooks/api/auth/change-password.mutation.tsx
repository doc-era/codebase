import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { logout } from "@/lib/session";

type ChangePasswordData = {
  currentPassword: string;
  newPassword: string;
};

type ChangePasswordResponse = {
  message: string;
};

export const useChangePasswordMutation = () => {
  const t = useTranslations();
  const axios = useAxios();

  return useMutation<ChangePasswordResponse, Error, ChangePasswordData>({
    mutationFn: async (data: ChangePasswordData) => {
      const response = await axios.patch("/auth/change-password", data);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success(data.message || t("org.profile.passwordChanged"));

      // Clear auth data and redirect to login since password change invalidates token
      setTimeout(() => logout(), 1500);
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data
          ?.message || t("org.profile.passwordError");
      toast.error(message);
    },
  });
};
