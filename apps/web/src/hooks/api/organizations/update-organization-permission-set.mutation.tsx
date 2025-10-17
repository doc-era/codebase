import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type UpdatePermissionSetData = {
  name?: string;
  description?: string;
  permissionIds?: string[];
};

type UpdatePermissionSetResponse = {
  id: string;
  name: string;
  description: string;
};

export const useUpdateOrganizationPermissionSetMutation = (
  orgId: string,
  permissionSetId: string
) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    UpdatePermissionSetResponse,
    Error,
    UpdatePermissionSetData
  >({
    mutationFn: async (data: UpdatePermissionSetData) => {
      const response = await axios.patch(
        `/organizations/${orgId}/permission-sets/${permissionSetId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate the permission sets list and the specific permission set
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "permission-sets"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "permission-sets", permissionSetId],
      });
    },
  });
};
