import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import { AxiosError } from "axios";

interface RequestCodeParams {
  token: string;
  email: string;
}

interface RequestCodeResponse {
  message: string;
  expiresIn: number;
}

export const useRequestSigningCode = ({
  onSuccess,
  onError,
}: {
  onSuccess?: (data: RequestCodeResponse) => void;
  onError?: (error: AxiosError<{ message?: string }>) => void;
}) => {
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async ({ token, email }: RequestCodeParams) => {
      const response = await axios.post<RequestCodeResponse>(
        `/public/sign/${token}/request-code`,
        { email }
      );
      return response.data;
    },
    onSuccess: (data: RequestCodeResponse) => {
      onSuccess?.(data);
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      onError?.(error);
    },
  });
};
