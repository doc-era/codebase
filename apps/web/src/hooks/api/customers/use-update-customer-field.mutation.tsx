import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";
import { CustomerField, CustomerFieldType } from "./use-customer-fields.query";

interface UpdateCustomerFieldData {
  name?: string;
  key?: string;
  type?: CustomerFieldType;
  isRequired?: boolean;
  defaultValue?: string | null;
  options?: string[] | null;
  validationRules?: Record<string, unknown>;
  displayOrder?: number;
  isActive?: boolean;
}

interface UseUpdateCustomerFieldMutationProps {
  organizationId: string;
  fieldId: string;
}

export const useUpdateCustomerFieldMutation = ({
  organizationId,
  fieldId,
}: UseUpdateCustomerFieldMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<CustomerField, AxiosError<{ message?: string }>, UpdateCustomerFieldData>({
    mutationFn: async (data: UpdateCustomerFieldData) => {
      const response = await axios.patch<CustomerField>(
        `/organizations/${organizationId}/customers/fields/${fieldId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", "fields", organizationId],
      });
      toast.success(t("customers.fields.toast.updated"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("customers.fields.toast.updateError"));
    },
  });
};

