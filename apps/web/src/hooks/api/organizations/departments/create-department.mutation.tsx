import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateDepartmentData, Department } from "@/types/department";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "@/hooks/api/useAxios";
import { AxiosError } from "axios";

interface UseCreateDepartmentMutationProps {
  organizationId: string;
}

export const useCreateDepartmentMutation = ({
  organizationId,
}: UseCreateDepartmentMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: CreateDepartmentData) => {
      const response = await axios.post<Department>(
        `/organizations/${organizationId}/departments`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["departments", "list", organizationId],
      });
      toast.success(t("org.departments.toasts.created"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || t("org.departments.toasts.createError")
      );
    },
  });
};
