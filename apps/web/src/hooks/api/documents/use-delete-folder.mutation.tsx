import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { buildFolderTreeQueryKey } from "./use-folder-tree.query";
import { buildListFoldersQueryKey } from "./use-list-folders.query";
import { AxiosError } from "axios";

interface DeleteFolderData {
  folderId: string;
}

interface DeleteFolderMutationProps {
  organizationId: string;
  onSuccess?: () => void;
}

export const useDeleteFolderMutation = ({
  organizationId,
  onSuccess,
}: DeleteFolderMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: DeleteFolderData) => {
      await axios.delete(
        `/organizations/${organizationId}/folders/${data.folderId}`
      );
    },
    onSuccess: () => {
      // Invalidate folder tree and list queries
      queryClient.invalidateQueries({
        queryKey: buildFolderTreeQueryKey(organizationId),
      });
      queryClient.invalidateQueries({
        queryKey: buildListFoldersQueryKey(organizationId),
      });
      toast.success("Pasta deletada com sucesso");
      onSuccess?.();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const message =
        error.response?.data?.message ||
        "Erro ao deletar pasta. Tente novamente.";
      toast.error(message);
    },
  });
};
