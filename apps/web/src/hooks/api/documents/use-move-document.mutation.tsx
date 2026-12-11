import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();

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
      toast.success(t("documents.toasts.moveSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.toasts.moveError")
      );
    },
  });
};
