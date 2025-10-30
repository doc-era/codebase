import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { OrganizationRole } from "../../../../types/approval-workflows";

type UseListMemberRolesQueryParams = {
  orgId: string;
  memberId: string;
  enabled?: boolean;
};

type ListMemberRolesResponse = {
  roles: OrganizationRole[];
};

export const useListMemberRolesQuery = ({
  orgId,
  memberId,
  enabled = true,
}: UseListMemberRolesQueryParams) => {
  const axios = useAxios();

  return useQuery<ListMemberRolesResponse, Error>({
    queryKey: ["organizations", orgId, "members", memberId, "roles"],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${orgId}/members/${memberId}/roles`
      );
      return response.data;
    },
    enabled: enabled && !!orgId && !!memberId,
  });
};
