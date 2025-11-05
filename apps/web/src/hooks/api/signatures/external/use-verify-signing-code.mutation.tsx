import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { usePublicAxios } from "../../usePublicAxios";
import { AxiosError } from "axios";

interface VerifyCodeParams {
  token: string;
  code: string;
}

interface VerifyCodeResponse {
  sessionToken: string;
  documentUrl: string;
  documentName: string;
  signerId: string;
  requestId: string;
  canSign: boolean;
  expiresIn: number;
}

export const useVerifySigningCode = () => {
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async ({ token, code }: VerifyCodeParams) => {
      const response = await axios.post<VerifyCodeResponse>(
        `/public/sign/${token}/verify-code`,
        { code }
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success("Código verificado com sucesso!");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const message =
        error.response?.data?.message || "Código inválido ou expirado.";
      toast.error(message);
    },
  });
};
