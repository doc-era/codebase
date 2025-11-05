import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { usePublicAxios } from "../../usePublicAxios";
import { AxiosError } from "axios";

interface ExecuteSignatureParams {
  token: string;
  sessionToken: string;
  cpf: string;
}

interface ExecuteSignatureResponse {
  success: boolean;
  message: string;
  signatureId: string;
}

export const useExecuteSignature = () => {
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async ({
      token,
      sessionToken,
      cpf,
    }: ExecuteSignatureParams) => {
      const response = await axios.post<ExecuteSignatureResponse>(
        `/public/sign/${token}/execute`,
        { sessionToken, cpf }
      );
      return response.data;
    },
    onSuccess: (data) => {
      toast.success(data.message);
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const message =
        error.response?.data?.message ||
        "Erro ao executar assinatura. Tente novamente.";
      toast.error(message);
    },
  });
};
