import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type PortalAccessStatus = "not_invited" | "invited" | "active" | "disabled";

export type CustomerPortalAccess = {
  status: PortalAccessStatus;
  email: string | null;
  invitedAt: string | null;
  activatedAt: string | null;
  lastLoginAt: string | null;
  representativeName: string | null;
  portalUrl: string | null;
};

export const buildCustomerPortalAccessQueryKey = (organizationId: string, customerId: string) => [
  "customers",
  organizationId,
  customerId,
  "portal-access",
];

export const useCustomerPortalAccess = (
  organizationId: string,
  customerId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<CustomerPortalAccess, Error>({
    queryKey: buildCustomerPortalAccessQueryKey(organizationId, customerId),
    queryFn: async () => {
      const response = await axios.get<CustomerPortalAccess>(
        `/organizations/${organizationId}/customers/${customerId}/portal-access`
      );
      return response.data;
    },
    retry: false,
    enabled: enabled && !!organizationId && !!customerId,
  });
};
