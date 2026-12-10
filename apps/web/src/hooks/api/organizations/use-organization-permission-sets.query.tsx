import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import type { PermissionSetSystemKey } from "@/lib/permission-sets";

type OrganizationPermission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

type OrganizationPermissionSet = {
  id: string;
  name: string;
  /** Set for the default sets; display the name with usePermissionSetName(). */
  systemKey: PermissionSetSystemKey | null;
  description: string;
  isActive: boolean;
  permissions: OrganizationPermission[];
  memberCount: number;
};

type ListPermissionSetsResponse = {
  permissionSets: OrganizationPermissionSet[];
};

export const useOrganizationPermissionSetsQuery = (
  orgId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<OrganizationPermissionSet[], Error>({
    queryKey: ["organizations", orgId, "permission-sets"],
    queryFn: async () => {
      const response = await axios.get<ListPermissionSetsResponse>(
        `/organizations/${orgId}/permission-sets`
      );
      return response.data.permissionSets;
    },
    enabled: enabled && !!orgId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
