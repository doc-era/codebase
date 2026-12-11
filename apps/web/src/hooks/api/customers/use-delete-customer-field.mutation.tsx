import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseDeleteCustomerFieldMutationProps {
  organizationId: string;
}

export const useDeleteCustomerFieldMutation = ({
  organizationId,
}: UseDeleteCustomerFieldMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, AxiosError<{ message?: string }>, string>({
    mutationFn: async (fieldId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/fields/${fieldId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", "fields", organizationId],
      });
      toast.success(t("customers.fields.toast.deleted"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("customers.fields.toast.deleteError"));
    },
  });
};

