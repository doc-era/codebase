import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface EmptyTrashMutationProps {
  organizationId: string;
}

export const useEmptyTrashMutation = ({
  organizationId,
}: EmptyTrashMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationFn: async () => {
      await axios.delete(`/organizations/${organizationId}/trash`);
    },
    onSuccess: () => {
      // Invalidate trash list
      queryClient.invalidateQueries({
        queryKey: ["trash", organizationId],
      });

      toast.success(t("documents.trash.toasts.emptySuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.trash.toasts.emptyError")
      );
    },
  });
};
