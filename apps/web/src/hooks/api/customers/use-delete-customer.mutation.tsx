import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";

interface UseDeleteCustomerMutationProps {
  organizationId: string;
}

export const useDeleteCustomerMutation = ({
  organizationId,
}: UseDeleteCustomerMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (customerId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/${customerId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", "stats", organizationId],
      });
      toast.success(t("customers.toast.deleted"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.toast.deleteError")
      );
    },
  });
};
