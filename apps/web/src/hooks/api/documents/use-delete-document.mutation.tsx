import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { buildFolderTreeQueryKey } from "./use-folder-tree.query";
import { buildListFoldersQueryKey } from "./use-list-folders.query";

interface DeleteDocumentData {
  documentId: string;
}

interface DeleteDocumentMutationProps {
  organizationId: string;
}

export const useDeleteDocumentMutation = ({
  organizationId,
}: DeleteDocumentMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: DeleteDocumentData) => {
      await axios.delete(
        `/organizations/${organizationId}/documents/${data.documentId}`
      );
    },
    onSuccess: () => {
      // Invalidate document list and folder tree queries

      queryClient.invalidateQueries({
        queryKey: buildFolderTreeQueryKey(organizationId),
      });
      queryClient.invalidateQueries({
        queryKey: buildListFoldersQueryKey(organizationId),
      });
      toast.success(t("documents.toasts.deleteSuccess"));
    },
    onError: () => {
      toast.error(t("documents.toasts.deleteError"));
    },
  });
};
