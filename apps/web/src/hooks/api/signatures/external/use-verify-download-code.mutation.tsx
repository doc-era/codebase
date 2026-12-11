import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface VerifyDownloadCodeDto {
  code: string;
}

interface VerifyDownloadCodeResponse {
  message: string;
  sessionToken: string;
}

interface UseVerifyDownloadCodeMutationProps {
  onSuccess?: (
    data: VerifyDownloadCodeResponse,
    variables: VerifyDownloadCodeDto & { token: string },
    context: unknown
  ) => void;
  onError?: (
    error: AxiosError<{ message?: string }>,
    variables: VerifyDownloadCodeDto & { token: string },
    context: unknown
  ) => void;
}

export const useVerifyDownloadCode = ({
  onSuccess,
  onError,
}: UseVerifyDownloadCodeMutationProps = {}) => {
  const axios = usePublicAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async ({
      token,
      code,
    }: VerifyDownloadCodeDto & { token: string }) => {
      const response = await axios.post<VerifyDownloadCodeResponse>(
        `/public/download/${token}/verify-code`,
        { code }
      );
      return response.data;
    },
    onSuccess: (data, variables, context) => {
      onSuccess?.(data, variables, context);
    },
    onError: (error: AxiosError<{ message?: string }>, variables, context) => {
      toast.error(
        error.response?.data?.message ||
          t("signing.errors.verifyCode")
      );
      onError?.(error, variables, context);
    },
  });
};
