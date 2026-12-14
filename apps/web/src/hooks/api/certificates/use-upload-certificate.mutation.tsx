import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { UserCertificate, UploadCertificateData } from "@/types/certificate";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

export const useUploadCertificateMutation = () => {
  const t = useTranslations();
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UploadCertificateData) => {
      const response = await axios.post<UserCertificate>(
        "/users/me/certificates",
        data
      );
      return response.data;
    },
    onSuccess: (data) => {
      // Invalidate certificates query to refetch the list
      queryClient.invalidateQueries({ queryKey: ["certificates"] });

      toast.success(t("org.certificates.toasts.uploaded"), {
        description: t("org.certificates.toasts.uploadedDescription", { name: data.name }),
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const message =
        error.response?.data?.message ||
        t("org.certificates.toasts.uploadErrorFallback");

      toast.error(t("org.certificates.toasts.uploadError"), {
        description: message,
      });
    },
  });
};
