import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type DeletePermissionSetResponse = {
  success: boolean;
};

export const useDeleteOrganizationPermissionSetMutation = (
  orgId: string,
  permissionSetId: string
) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<DeletePermissionSetResponse, Error>({
    mutationFn: async () => {
      const response = await axios.delete(
        `/organizations/${orgId}/permission-sets/${permissionSetId}`
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate the permission sets list
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "permission-sets"],
      });
    },
  });
};
