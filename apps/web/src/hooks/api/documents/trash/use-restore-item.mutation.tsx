import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { buildFolderTreeQueryKey } from "../use-folder-tree.query";
import { buildListFoldersQueryKey } from "../use-list-folders.query";

interface RestoreItemData {
  itemId: string;
  itemType: "document" | "folder" | "version";
}

interface RestoreItemMutationProps {
  organizationId: string;
}

export const useRestoreItemMutation = ({
  organizationId,
}: RestoreItemMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: RestoreItemData) => {
      await axios.post(
        `/organizations/${organizationId}/trash/${data.itemType}/${data.itemId}/restore`
      );
    },
    onSuccess: () => {
      // Invalidate trash list
      queryClient.invalidateQueries({
        queryKey: ["trash", organizationId],
      });

      // Invalidate document list and folder tree queries
      queryClient.invalidateQueries({
        queryKey: buildFolderTreeQueryKey(organizationId),
      });
      queryClient.invalidateQueries({
        queryKey: buildListFoldersQueryKey(organizationId),
      });

      toast.success("Item restaurado com sucesso");
    },
    onError: () => {
      toast.error("Erro ao restaurar item. Tente novamente.");
    },
  });
};
