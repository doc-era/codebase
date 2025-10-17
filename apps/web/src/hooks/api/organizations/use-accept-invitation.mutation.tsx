import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type AcceptInvitationResponse = {
  organization: {
    id: string;
    name: string;
    joinedAt: string;
    permissionSets: Array<{
      id: string;
      name: string;
      permissions: string[];
    }>;
  };
};

export const useAcceptInvitationMutation = () => {
  const axios = useAxios();

  return useMutation<AcceptInvitationResponse, Error, string>({
    mutationFn: async (token: string) => {
      const response = await axios.post(
        `/organizations/invitations/${token}/accept`
      );
      return response.data;
    },
  });
};
