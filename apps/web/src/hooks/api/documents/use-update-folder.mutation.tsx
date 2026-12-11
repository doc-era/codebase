import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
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
  const t = useTranslations();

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
      toast.success(t("documents.folders.toasts.updateSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          t("documents.folders.toasts.updateError")
      );
    },
  });
};
