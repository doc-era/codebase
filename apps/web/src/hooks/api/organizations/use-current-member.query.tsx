import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type OrganizationMember = {
  id: string;
  organizationId: string;
  userId: string;
  biometricVerificationId: string | null;
  isActive: boolean;
  joinedAt: string;
  createdAt: string;
  updatedAt: string;
};

type UseCurrentMemberQueryParams = {
  orgId: string;
  enabled?: boolean;
};

export const useCurrentMemberQuery = ({
  orgId,
  enabled = true,
}: UseCurrentMemberQueryParams) => {
  const axios = useAxios();

  return useQuery<OrganizationMember>({
    queryKey: ["current-member", orgId],
    queryFn: async () => {
      const response = await axios.get(`/organizations/${orgId}/members/me`);
      return response.data;
    },
    enabled: enabled && !!orgId,
  });
};
