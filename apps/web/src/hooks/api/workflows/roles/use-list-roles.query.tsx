import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { OrganizationRole } from "../../../../types/approval-workflows";

type UseListRolesQueryParams = {
  orgId: string;
  includeInactive?: boolean;
  enabled?: boolean;
};

type ListRolesResponse = {
  roles: OrganizationRole[];
};

export const useListRolesQuery = ({
  orgId,
  includeInactive,
  enabled = true,
}: UseListRolesQueryParams) => {
  const axios = useAxios();

  return useQuery<ListRolesResponse, Error>({
    queryKey: ["organizations", orgId, "roles", includeInactive],
    queryFn: async () => {
      const params: Record<string, boolean> = {};
      if (includeInactive !== undefined) {
        params.includeInactive = includeInactive;
      }

      const response = await axios.get(`/organizations/${orgId}/roles`, {
        params,
      });
      return response.data;
    },
    enabled: enabled && !!orgId,
  });
};
