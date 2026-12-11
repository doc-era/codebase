import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";

interface UseRemoveRoleMutationProps {
  organizationId: string;
  memberId: string;
}

export const useRemoveRoleMutation = ({
  organizationId,
  memberId,
}: UseRemoveRoleMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (roleId: string) => {
      const response = await axios.delete(
        `/organizations/${organizationId}/members/${memberId}/roles/${roleId}`
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "members",
          memberId,
          "roles",
        ],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "roles"],
      });
      toast.success(t("workflows.roles.toasts.removeSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("workflows.roles.toasts.removeError"));
    },
  });
};
