import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type CancelInvitationResponse = {
  id: string;
  status: string;
  cancelledAt: string;
};

export const useCancelInvitationMutation = (orgId: string) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<CancelInvitationResponse, Error, string>({
    mutationFn: async (invitationId: string) => {
      const response = await axios.delete(
        `/organizations/${orgId}/invitations/${invitationId}`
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
