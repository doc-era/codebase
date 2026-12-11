import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "../../useAxios";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UseDeleteDocumentTypeMutationProps {
  organizationId: string;
}

export const useDeleteDocumentTypeMutation = ({
  organizationId,
}: UseDeleteDocumentTypeMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(
        `/organizations/${organizationId}/document-types/${id}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "document-types"],
      });
      toast.success(t("documents.documentTypes.toasts.deleteSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.documentTypes.toasts.deleteError")
      );
    },
  });
};
