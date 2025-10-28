import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";

type UseListMembersByRoleQueryParams = {
  orgId: string;
  roleId: string;
  enabled?: boolean;
};

export type MemberWithRole = {
  id: string;
  userId: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
};

type ListMembersByRoleResponse = {
  members: MemberWithRole[];
};

export const useListMembersByRoleQuery = ({
  orgId,
  roleId,
  enabled = true,
}: UseListMembersByRoleQueryParams) => {
  const axios = useAxios();

  return useQuery<ListMembersByRoleResponse, Error>({
    queryKey: ["organizations", orgId, "roles", roleId, "members"],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${orgId}/roles/${roleId}/members`
      );
      return response.data;
    },
    enabled: enabled && !!orgId && !!roleId,
  });
};
