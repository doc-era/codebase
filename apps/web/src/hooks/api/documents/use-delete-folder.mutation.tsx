import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();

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
      toast.success(t("documents.folders.toasts.deleteSuccess"));
      onSuccess?.();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const message =
        error.response?.data?.message ||
        t("documents.folders.toasts.deleteError");
      toast.error(message);
    },
  });
};
