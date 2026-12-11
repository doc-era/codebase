import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import { buildCustomerPortalAccessQueryKey, CustomerPortalAccess } from "./use-customer-portal-access.query";

export type InviteCustomerToPortalData = {
  email: string;
  representativeName?: string;
  representativeCpf?: string;
};

export const useInviteCustomerToPortal = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<CustomerPortalAccess, Error, InviteCustomerToPortalData>({
    mutationFn: async (data) => {
      const response = await axios.post<CustomerPortalAccess>(
        `/organizations/${organizationId}/customers/${customerId}/portal-access`,
        data
      );
      return response.data;
    },
    onSuccess: (access) => {
      queryClient.setQueryData(buildCustomerPortalAccessQueryKey(organizationId, customerId), access);
      toast.success(t("customers.portalAccess.toast.invited"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string | string[] }>;
      const message = axiosError.response?.data?.message;
      toast.error((Array.isArray(message) ? message[0] : message) || t("customers.portalAccess.toast.inviteError"));
    },
  });
};
