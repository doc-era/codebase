import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { buildFolderTreeQueryKey } from "./use-folder-tree.query";
import { buildListFoldersQueryKey } from "./use-list-folders.query";

interface UpdateFolderData {
  folderId: string;
  name?: string;
  description?: string;
  departmentIds?: string[];
}

interface UpdateFolderMutationProps {
  organizationId: string;
}

export const useUpdateFolderMutation = ({
  organizationId,
}: UpdateFolderMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UpdateFolderData) => {
      const { folderId, ...body } = data;
      const response = await axios.patch(
        `/organizations/${organizationId}/folders/${folderId}`,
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
      toast.success("Pasta atualizada com sucesso");
    },
    onError: () => {
      toast.error("Erro ao atualizar pasta. Tente novamente.");
    },
  });
};
