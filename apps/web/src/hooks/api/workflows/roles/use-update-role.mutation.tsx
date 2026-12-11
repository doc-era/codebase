import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";
import { useTranslations } from "next-intl";
import { UpdateRoleDto, OrganizationRole } from "@/types/approval-workflows";

interface UseUpdateRoleMutationProps {
  organizationId: string;
  roleId: string;
}

export const useUpdateRoleMutation = ({
  organizationId,
  roleId,
}: UseUpdateRoleMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const t = useTranslations();

  return useMutation({
    mutationFn: async (data: UpdateRoleDto) => {
      const response = await axios.put<OrganizationRole>(
        `/organizations/${organizationId}/roles/${roleId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "roles"],
      });
      toast.success(t("workflows.roles.toasts.updateSuccess"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("workflows.roles.toasts.updateError"));
    },
  });
};
