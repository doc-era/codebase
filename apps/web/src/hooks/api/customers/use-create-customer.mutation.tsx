import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import type { Locale } from "@doc-era/i18n";
import { Customer } from "./use-customers-list.query";

type CreateCustomerData = {
  name: string;
  email?: string | null;
  phone?: string | null;
  document?: string | null;
  isActive?: boolean;
  /** null = the organization's default language. */
  language?: Locale | null;
  metadata?: Record<string, unknown>;
};

interface UseCreateCustomerMutationProps {
  organizationId: string;
}

export const useCreateCustomerMutation = ({
  organizationId,
}: UseCreateCustomerMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<Customer, Error, CreateCustomerData>({
    mutationFn: async (data: CreateCustomerData) => {
      const response = await axios.post<Customer>(
        `/organizations/${organizationId}/customers`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", "stats", organizationId],
      });
      toast.success(t("customers.toast.created"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.toast.createError")
      );
    },
  });
};
