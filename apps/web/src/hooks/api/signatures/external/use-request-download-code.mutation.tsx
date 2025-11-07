import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface RequestDownloadCodeDto {
  email: string;
}

interface RequestDownloadCodeResponse {
  message: string;
}

interface UseRequestDownloadCodeMutationProps {
  onSuccess?: (
    data: RequestDownloadCodeResponse,
    variables: RequestDownloadCodeDto & { token: string },
    context: unknown
  ) => void;
  onError?: (
    error: AxiosError<{ message?: string }>,
    variables: RequestDownloadCodeDto & { token: string },
    context: unknown
  ) => void;
}

export const useRequestDownloadCode = ({
  onSuccess,
  onError,
}: UseRequestDownloadCodeMutationProps = {}) => {
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async ({
      token,
      email,
    }: RequestDownloadCodeDto & { token: string }) => {
      const response = await axios.post<RequestDownloadCodeResponse>(
        `/public/download/${token}/request-code`,
        { email }
      );
      return response.data;
    },
    onSuccess: (data, variables, context) => {
      toast.success(data.message || "Código de acesso enviado com sucesso!");
      onSuccess?.(data, variables, context);
    },
    onError: (error: AxiosError<{ message?: string }>, variables, context) => {
      toast.error(
        error.response?.data?.message ||
          "Erro ao solicitar código. Tente novamente."
      );
      onError?.(error, variables, context);
    },
  });
};








