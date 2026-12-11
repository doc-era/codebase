import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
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
  const t = useTranslations();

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

      toast.success(t("documents.trash.toasts.restoreSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.trash.toasts.restoreError")
      );
    },
  });
};
