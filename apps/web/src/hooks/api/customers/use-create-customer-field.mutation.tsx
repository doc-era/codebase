import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";
import { CustomerField, CustomerFieldType } from "./use-customer-fields.query";

interface CreateCustomerFieldData {
  name: string;
  key: string;
  type: CustomerFieldType;
  isRequired?: boolean;
  defaultValue?: string | null;
  options?: string[] | null;
  validationRules?: Record<string, unknown>;
  displayOrder?: number;
  isActive?: boolean;
}

interface UseCreateCustomerFieldMutationProps {
  organizationId: string;
}

export const useCreateCustomerFieldMutation = ({
  organizationId,
}: UseCreateCustomerFieldMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<CustomerField, AxiosError<{ message?: string }>, CreateCustomerFieldData>({
    mutationFn: async (data: CreateCustomerFieldData) => {
      const response = await axios.post<CustomerField>(
        `/organizations/${organizationId}/customers/fields`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", "fields", organizationId],
      });
      toast.success(t("customers.fields.toast.created"));
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || t("customers.fields.toast.createError"));
    },
  });
};

