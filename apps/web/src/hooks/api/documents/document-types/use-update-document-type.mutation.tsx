import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UpdateDocumentTypeDto, DocumentType } from "@/types/document";
import { toast } from "sonner";
import { useAxios } from "../../useAxios";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UseUpdateDocumentTypeMutationProps {
  organizationId: string;
}

export const useUpdateDocumentTypeMutation = ({
  organizationId,
}: UseUpdateDocumentTypeMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: UpdateDocumentTypeDto;
    }) => {
      const response = await axios.patch<DocumentType>(
        `/organizations/${organizationId}/document-types/${id}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "document-types"],
      });
      toast.success(t("documents.documentTypes.toasts.updateSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.documentTypes.toasts.updateError")
      );
    },
  });
};
