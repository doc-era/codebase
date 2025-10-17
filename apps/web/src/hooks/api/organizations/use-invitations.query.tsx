import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type Invitation = {
  id: string;
  email: string;
  status: "pending" | "accepted" | "cancelled";
  invitedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  permissionSet: {
    id: string;
    name: string;
    description: string;
  };
  createdAt: string;
  acceptedAt: string | null;
  cancelledAt: string | null;
  cancelledBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
};

type InvitationsResponse = {
  invitations: Invitation[];
};

export const useInvitationsQuery = (
  orgId: string,
  status?: "pending" | "accepted" | "cancelled"
) => {
  const axios = useAxios();

  return useQuery<InvitationsResponse, Error>({
    queryKey: ["organizations", orgId, "invitations", status],
    queryFn: async () => {
      const params = status ? { status } : {};
      const response = await axios.get(`/organizations/${orgId}/invitations`, {
        params,
      });
      return response.data;
    },
  });
};
