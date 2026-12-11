import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AssignDocumentTypesDto } from "@/types/document";
import { toast } from "sonner";
import { useAxios } from "../../useAxios";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UseAssignDocumentTypesMutationProps {
  organizationId: string;
}

interface AssignDocumentTypesResponse {
  success: boolean;
  assignedTypes: Array<{
    id: string;
    name: string;
  }>;
}

export const useAssignDocumentTypesMutation = ({
  organizationId,
}: UseAssignDocumentTypesMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async ({
      documentId,
      data,
    }: {
      documentId: string;
      data: AssignDocumentTypesDto;
    }) => {
      const response = await axios.put<AssignDocumentTypesResponse>(
        `/organizations/${organizationId}/documents/${documentId}/types`,
        data
      );
      return response.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "documents",
          variables.documentId,
          "types",
        ],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders"],
      });
      toast.success(t("documents.documentTypes.toasts.assignSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.documentTypes.toasts.assignError")
      );
    },
  });
};
