import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UploadFileResponse {
  id: string;
  key: string;
  originalFilename?: string;
  size: number;
  mimeType: string;
}

interface UseUploadFileMutationProps {
  organizationId: string;
  folder?: string;
}

export const useUploadFileMutation = ({
  organizationId,
  folder = "documents",
}: UseUploadFileMutationProps) => {
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (file: File): Promise<UploadFileResponse> => {
      const formData = new FormData();
      formData.append("file", file);

      const response = await axios.post<UploadFileResponse>(
        `/storage/${organizationId}/upload?folder=${folder}`,
        formData,
        {
          // Uploads can take longer than the default timeout
          timeout: 0,
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      return response.data;
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.toasts.uploadFileError")
      );
    },
  });
};
