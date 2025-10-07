import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type ResetPasswordData = {
  token: string;
  newPassword: string;
};

type ResetPasswordResponse = {
  message: string;
};

export const useResetPasswordMutation = () => {
  const axios = useAxios();

  return useMutation<ResetPasswordResponse, Error, ResetPasswordData>({
    mutationFn: async (data: ResetPasswordData) => {
      const response = await axios.post("/auth/reset-password", data);
      return response.data;
    },
    onSuccess: () => {
      // Redirect to login page after successful password reset
      window.location.href = "/auth/login";
    },
  });
};
