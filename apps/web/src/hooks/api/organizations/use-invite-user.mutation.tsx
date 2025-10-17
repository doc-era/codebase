import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type InviteUserData = {
  email: string;
  permissionSetId: string;
};

type InviteUserResponse = {
  id: string;
  email: string;
  organizationId: string;
  permissionSetId: string;
  status: string;
  createdAt: string;
};

export const useInviteUserMutation = (orgId: string) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<InviteUserResponse, Error, InviteUserData>({
    mutationFn: async (data: InviteUserData) => {
      const response = await axios.post(
        `/organizations/${orgId}/invitations`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate invitations list
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "invitations"],
      });
    },
  });
};
