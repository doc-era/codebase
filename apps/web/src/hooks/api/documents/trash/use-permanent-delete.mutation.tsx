import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface PermanentDeleteData {
  itemId: string;
  itemType: "document" | "folder" | "version";
}

interface PermanentDeleteMutationProps {
  organizationId: string;
}

export const usePermanentDeleteMutation = ({
  organizationId,
}: PermanentDeleteMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: PermanentDeleteData) => {
      await axios.delete(
        `/organizations/${organizationId}/trash/${data.itemType}/${data.itemId}`
      );
    },
    onSuccess: () => {
      // Invalidate trash list
      queryClient.invalidateQueries({
        queryKey: ["trash", organizationId],
      });

      toast.success(t("documents.trash.toasts.purgeSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("documents.trash.toasts.purgeError")
      );
    },
  });
};
