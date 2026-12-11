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

export const useOrganizationPermissionSetQuery = (
  orgId: string,
  permissionSetId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<OrganizationPermissionSet, Error>({
    queryKey: ["organizations", orgId, "permission-sets", permissionSetId],
    queryFn: async () => {
      const response = await axios.get<OrganizationPermissionSet>(
        `/organizations/${orgId}/permission-sets/${permissionSetId}`
      );
      return response.data;
    },
    enabled: enabled && !!orgId && !!permissionSetId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};
