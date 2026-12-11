import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateDocumentData, Document } from "@/types/document";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseCreateDocumentMutationProps {
  organizationId: string;
}

export const useCreateDocumentMutation = ({
  organizationId,
}: UseCreateDocumentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: CreateDocumentData) => {
      const response = await axios.post<Document>(
        `/organizations/${organizationId}/documents`,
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
      toast.success(t("documents.toasts.createSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("documents.toasts.createError"));
    },
  });
};
