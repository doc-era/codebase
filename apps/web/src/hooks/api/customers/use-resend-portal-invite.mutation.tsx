import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { buildCustomerPortalAccessQueryKey, CustomerPortalAccess } from "./use-customer-portal-access.query";

export const useResendPortalInvite = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<CustomerPortalAccess, Error, void>({
    mutationFn: async () => {
      const response = await axios.post<CustomerPortalAccess>(
        `/organizations/${organizationId}/customers/${customerId}/portal-access/resend`
      );
      return response.data;
    },
    onSuccess: (access) => {
      queryClient.setQueryData(buildCustomerPortalAccessQueryKey(organizationId, customerId), access);
      toast.success(t("customers.portalAccess.toast.resent"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(axiosError.response?.data?.message || t("customers.portalAccess.toast.resendError"));
    },
  });
};
