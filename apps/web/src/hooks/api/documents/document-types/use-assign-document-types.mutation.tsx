import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AssignDocumentTypesDto } from "@/types/document";
import { toast } from "sonner";
import { useAxios } from "../../useAxios";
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
      toast.success("Tipos de documento atribuídos com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao atribuir tipos de documento"
      );
    },
  });
};
