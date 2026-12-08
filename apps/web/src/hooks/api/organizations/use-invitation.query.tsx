import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type InvitationResponse = {
  id: string;
  email: string;
  status: "pending" | "accepted" | "cancelled";
  organization: {
    id: string;
    name: string;
  };
  permissionSet: {
    id: string;
    name: string;
    description: string;
  };
  invitedBy: {
    firstName: string;
    lastName: string;
  };
  createdAt: string;
  expiresAt: string;
  isExpired: boolean;
};

export const useInvitationQuery = (token: string, enabled = true) => {
  const axios = useAxios();

  return useQuery<InvitationResponse, Error>({
    queryKey: ["invitations", token],
    queryFn: async () => {
      const response = await axios.get(`/organizations/invitations/${token}`);
      return response.data;
    },
    enabled: enabled && !!token,
  });
};
