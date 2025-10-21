import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { buildFolderTreeQueryKey } from "./use-folder-tree.query";
import { buildListFoldersQueryKey } from "./use-list-folders.query";
import { AxiosError } from "axios";

interface MoveDocumentData {
  documentId: string;
  targetFolderId?: string | null;
}

interface MoveDocumentMutationProps {
  organizationId: string;
}

export const useMoveDocumentMutation = ({
  organizationId,
}: MoveDocumentMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: MoveDocumentData) => {
      const { documentId, ...body } = data;
      const response = await axios.patch(
        `/organizations/${organizationId}/documents/${documentId}/move`,
        body
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate folder tree and list queries
      queryClient.invalidateQueries({
        queryKey: buildFolderTreeQueryKey(organizationId),
      });
      queryClient.invalidateQueries({
        queryKey: buildListFoldersQueryKey(organizationId),
      });
      toast.success("Documento movido com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          "Erro ao mover documento. Tente novamente."
      );
    },
  });
};
