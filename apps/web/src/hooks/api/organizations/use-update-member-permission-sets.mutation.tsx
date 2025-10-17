import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type UpdateMemberPermissionSetsData = {
  permissionSetIds: string[];
};

type UpdateMemberPermissionSetsResponse = {
  id: string;
  permissionSets: Array<{
    id: string;
    name: string;
    description: string;
  }>;
};

export const useUpdateMemberPermissionSetsMutation = (
  orgId: string,
  memberId: string
) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    UpdateMemberPermissionSetsResponse,
    Error,
    UpdateMemberPermissionSetsData
  >({
    mutationFn: async (data: UpdateMemberPermissionSetsData) => {
      const response = await axios.patch(
        `/organizations/${orgId}/members/${memberId}/permission-sets`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate members list to refresh the data
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "members"],
      });
    },
  });
};
