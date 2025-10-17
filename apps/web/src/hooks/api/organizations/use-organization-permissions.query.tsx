import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type OrganizationPermission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

type ListPermissionsResponse = {
  permissions: OrganizationPermission[];
};

export const useOrganizationPermissionsQuery = (
  orgId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<OrganizationPermission[], Error>({
    queryKey: ["organizations", orgId, "permissions"],
    queryFn: async () => {
      const response = await axios.get<ListPermissionsResponse>(
        `/organizations/${orgId}/permissions`
      );
      return response.data.permissions;
    },
    enabled: enabled && !!orgId,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
};
