import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();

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
      toast.success(data.message || t("signing.download.toast.codeSent"));
      onSuccess?.(data, variables, context);
    },
    onError: (error: AxiosError<{ message?: string }>, variables, context) => {
      toast.error(
        error.response?.data?.message ||
          t("signing.errors.requestCode")
      );
      onError?.(error, variables, context);
    },
  });
};
