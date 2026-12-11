import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

interface UploadVersionParams {
  organizationId: string;
  documentId: string;
  storageFileId: string;
  uploadNotes?: string;
}

interface UploadVersionResponse {
  id: string;
  documentId: string;
  versionNumber: number;
  storageFileId: string;
  uploadedByUserId: string;
  uploadNotes: string | null;
  createdAt: string;
  storageFile: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
  };
}

export const useUploadVersionMutation = ({
  organizationId,
  documentId,
}: {
  organizationId: string;
  documentId: string;
}) => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation<
    UploadVersionResponse,
    AxiosError<{ message?: string }>,
    Omit<UploadVersionParams, "organizationId" | "documentId">
  >({
    mutationFn: async (data) => {
      const response = await axios.post<UploadVersionResponse>(
        `/organizations/${organizationId}/documents/${documentId}/versions`,
        data,
        // Creating a version processes the uploaded file: no default timeout
        { timeout: 0 }
      );
      return response.data;
    },
    onSuccess: () => {
      toast.success(t("documents.toasts.versionCreateSuccess"));
      // Invalidate versions query
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "documents",
          documentId,
          "versions",
        ],
      });
      // Invalidate tree query to update latest version
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders", "tree"],
      });
    },
    onError: (error) => {
      toast.error(
        error.response?.data?.message || t("documents.toasts.versionCreateError")
      );
    },
  });
};
