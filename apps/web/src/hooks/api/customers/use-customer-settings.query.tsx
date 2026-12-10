import { QueryClient, useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type CustomerSettings = {
  clientFoldersEnabled: boolean;
  clientFoldersParentFolder: { id: string; name: string } | null;
  portalEnabled: boolean;
  clientFolderTemplate: string[];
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

/**
 * Client and service folders change when the option is saved or a rebuild
 * runs: refresh the queries that show a folderId and the folder tree.
 */
export const invalidateCustomerFolderQueries = (queryClient: QueryClient, organizationId: string) => {
  queryClient.invalidateQueries({ queryKey: ["customers", organizationId] });
  queryClient.invalidateQueries({ queryKey: ["customers", "list", organizationId] });
  queryClient.invalidateQueries({ queryKey: ["customer-service-flow", organizationId] });
  queryClient.invalidateQueries({ queryKey: ["customer-service-flows", "list", organizationId] });
  queryClient.invalidateQueries({ queryKey: ["organizations", organizationId, "folders"] });
};
