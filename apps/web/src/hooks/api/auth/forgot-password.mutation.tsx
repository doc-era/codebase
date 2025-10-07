import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type ForgotPasswordData = {
  email: string;
};

type ForgotPasswordResponse = {
  message: string;
};

export const useForgotPasswordMutation = () => {
  const axios = useAxios();

  return useMutation<ForgotPasswordResponse, Error, ForgotPasswordData>({
    mutationFn: async (data: ForgotPasswordData) => {
      const response = await axios.post("/auth/forgot-password", data);
      return response.data;
    },
  });
};
