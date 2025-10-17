"use client";

import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type ResendVerificationParams = {
  email: string;
};

type ResendVerificationResponse = {
  message: string;
};

export const useResendVerificationMutation = () => {
  const axios = useAxios();

  return useMutation<
    ResendVerificationResponse,
    Error,
    ResendVerificationParams
  >({
    mutationFn: async (params: ResendVerificationParams) => {
      const response = await axios.post(
        "/users/auth/resend-verification",
        params
      );
      return response.data;
    },
  });
};
