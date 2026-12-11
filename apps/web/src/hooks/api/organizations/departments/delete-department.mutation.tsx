import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";

interface UseDeleteDepartmentMutationProps {
  organizationId: string;
}

export const useDeleteDepartmentMutation = ({
  organizationId,
}: UseDeleteDepartmentMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (departmentId: string) => {
      const response = await axios.delete(
        `/organizations/${organizationId}/departments/${departmentId}`
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["departments", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["members", "list", organizationId],
      });
      toast.success(t("org.departments.toasts.deleted"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("org.departments.toasts.deleteError")
      );
    },
  });
};
