import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";

interface UseDeleteRoleMutationProps {
  organizationId: string;
}

export const useDeleteRoleMutation = ({
  organizationId,
}: UseDeleteRoleMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (roleId: string) => {
      const response = await axios.delete(
        `/organizations/${organizationId}/roles/${roleId}`
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "roles"],
      });
      toast.success(t("workflows.roles.toasts.deleteSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("workflows.roles.toasts.deleteError"));
    },
  });
};
