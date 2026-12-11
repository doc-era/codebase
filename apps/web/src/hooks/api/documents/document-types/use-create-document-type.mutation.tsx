import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateDocumentTypeDto, DocumentType } from "@/types/document";
import { toast } from "sonner";
import { useAxios } from "../../useAxios";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UseCreateDocumentTypeMutationProps {
  organizationId: string;
}

export const useCreateDocumentTypeMutation = ({
  organizationId,
}: UseCreateDocumentTypeMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: CreateDocumentTypeDto) => {
      const response = await axios.post<DocumentType>(
        `/organizations/${organizationId}/document-types`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "document-types"],
      });
      toast.success(t("documents.documentTypes.toasts.createSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.documentTypes.toasts.createError")
      );
    },
  });
};
