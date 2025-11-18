import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import { AxiosError } from "axios";

interface ExecuteSignatureParams {
  token: string;
  sessionToken: string;
  cpf: string;
  signatureImageId?: string;
}

interface ExecuteSignatureResponse {
  success: boolean;
  message: string;
  signatureId: string;
}

export const useExecuteSignature = ({
  onSuccess,
  onError,
}: {
  onSuccess?: (data: ExecuteSignatureResponse) => void;
  onError?: (error: AxiosError<{ message?: string }>) => void;
}) => {
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async ({
      token,
      sessionToken,
      cpf,
      signatureImageId,
    }: ExecuteSignatureParams) => {
      const response = await axios.post<ExecuteSignatureResponse>(
        `/public/sign/${token}/execute`,
        { sessionToken, cpf, signatureImageId }
      );
      return response.data;
    },
    onSuccess: (data) => {
      onSuccess?.(data);
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      onError?.(error);
    },
  });
};
