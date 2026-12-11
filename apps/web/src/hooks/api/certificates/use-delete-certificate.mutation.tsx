import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

export const useDeleteCertificateMutation = () => {
  const t = useTranslations();
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (certificateId: string) => {
      await axios.delete(`/users/me/certificates/${certificateId}`);
    },
    onSuccess: () => {
      // Invalidate certificates query to refetch the list
      queryClient.invalidateQueries({ queryKey: ["certificates"] });

      toast.success(t("org.certificates.toasts.deleted"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const message =
        error.response?.data?.message ||
        t("org.certificates.toasts.deleteErrorFallback");

      toast.error(t("org.certificates.toasts.deleteError"), {
        description: message,
      });
    },
  });
};
