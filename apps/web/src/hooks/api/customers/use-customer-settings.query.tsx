import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type CustomerSettings = {
  clientFoldersEnabled: boolean;
  clientFoldersParentFolder: { id: string; name: string } | null;
};

export const buildCustomerSettingsQueryKey = (organizationId: string) => [
  "customer-settings",
  organizationId,
];

export const useCustomerSettingsQuery = (organizationId: string, enabled: boolean = true) => {
  const axios = useAxios();

  return useQuery<CustomerSettings, Error>({
    queryKey: buildCustomerSettingsQueryKey(organizationId),
    queryFn: async () => {
      const response = await axios.get<CustomerSettings>(
        `/organizations/${organizationId}/customer-settings`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};
