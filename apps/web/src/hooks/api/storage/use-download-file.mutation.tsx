import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface SignedUrlResponse {
  url: string;
  expiresIn: number;
}

export const useDownloadFileMutation = () => {
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (storageFileId: string): Promise<SignedUrlResponse> => {
      // purpose=download: recorded in the audit log as a download, not a view.
      const response = await axios.get<SignedUrlResponse>(
        `/storage/signed-url/${storageFileId}`,
        { params: { purpose: "download" } }
      );
      return response.data;
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.toasts.downloadError")
      );
    },
  });
};
