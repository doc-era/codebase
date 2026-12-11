import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface GenerateDownloadUrlResponse {
  downloadUrl: string;
  expiresIn: number;
  fileName: string;
}

interface UseGenerateDownloadUrlMutationProps {
  onSuccess?: (
    data: GenerateDownloadUrlResponse,
    variables: { sessionToken: string },
    context: unknown
  ) => void;
  onError?: (
    error: AxiosError<{ message?: string }>,
    variables: { sessionToken: string },
    context: unknown
  ) => void;
}

export const useGenerateDownloadUrl = ({
  onSuccess,
  onError,
}: UseGenerateDownloadUrlMutationProps = {}) => {
  const axios = usePublicAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async ({ sessionToken }: { sessionToken: string }) => {
      const response = await axios.get<GenerateDownloadUrlResponse>(
        `/public/download/${sessionToken}/file`
      );
      return response.data;
    },
    onSuccess: (data, variables, context) => {
      onSuccess?.(data, variables, context);
    },
    onError: (error: AxiosError<{ message?: string }>, variables, context) => {
      toast.error(
        error.response?.data?.message ||
          t("signing.download.errors.generateUrl")
      );
      onError?.(error, variables, context);
    },
  });
};


