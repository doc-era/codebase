import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { buildFolderTreeQueryKey } from "./use-folder-tree.query";
import { buildListFoldersQueryKey } from "./use-list-folders.query";
import { AxiosError } from "axios";

interface MoveFolderData {
  folderId: string;
  targetParentFolderId?: string | null;
}

interface MoveFolderMutationProps {
  organizationId: string;
}

export const useMoveFolderMutation = ({
  organizationId,
}: MoveFolderMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: MoveFolderData) => {
      const { folderId, ...body } = data;
      const response = await axios.patch(
        `/organizations/${organizationId}/folders/${folderId}/move`,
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
      toast.success(t("documents.folders.toasts.moveSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          t("documents.folders.toasts.moveError")
      );
    },
  });
};
