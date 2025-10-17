import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type CreatePermissionSetData = {
  name: string;
  description: string;
  permissionIds: string[];
};

type CreatePermissionSetResponse = {
  id: string;
  name: string;
  description: string;
};

export const useCreateOrganizationPermissionSetMutation = (orgId: string) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    CreatePermissionSetResponse,
    Error,
    CreatePermissionSetData
  >({
    mutationFn: async (data: CreatePermissionSetData) => {
      const response = await axios.post(
        `/organizations/${orgId}/permission-sets`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate the permission sets list to refetch
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "permission-sets"],
      });
    },
  });
};
