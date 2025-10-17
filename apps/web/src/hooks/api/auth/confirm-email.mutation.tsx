"use client";

import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type ConfirmEmailParams = {
  token: string;
};

type ConfirmEmailResponse = {
  message: string;
};

export const useConfirmEmailMutation = () => {
  const axios = useAxios();

  return useMutation<ConfirmEmailResponse, Error, ConfirmEmailParams>({
    mutationFn: async (params: ConfirmEmailParams) => {
      const response = await axios.post("/users/auth/confirm-email", params);
      return response.data;
    },
  });
};
