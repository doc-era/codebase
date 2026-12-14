import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AssignMemberDepartmentsData } from "@/types/department";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";

interface UseAssignMemberDepartmentsMutationProps {
  organizationId: string;
}

export const useAssignMemberDepartmentsMutation = ({
  organizationId,
}: UseAssignMemberDepartmentsMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async ({
      memberId,
      data,
    }: {
      memberId: string;
      data: AssignMemberDepartmentsData;
    }) => {
      const response = await axios.put(
        `/organizations/${organizationId}/departments/members/${memberId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["members", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["departments", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["departments", "get", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "departments",
          "with-members",
        ],
      });
      toast.success(t("org.departments.toasts.assigned"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("org.departments.toasts.assignError")
      );
    },
  });
};
