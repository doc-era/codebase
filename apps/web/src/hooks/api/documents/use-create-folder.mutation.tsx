import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateFolderData, DocumentFolder } from "@/types/document";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseCreateFolderMutationProps {
  organizationId: string;
}

export const useCreateFolderMutation = ({
  organizationId,
}: UseCreateFolderMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: CreateFolderData) => {
      const response = await axios.post<DocumentFolder>(
        `/organizations/${organizationId}/folders`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders", "tree"],
      });
      toast.success(t("documents.folders.toasts.createSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          t("documents.folders.toasts.createError")
      );
    },
  });
};
