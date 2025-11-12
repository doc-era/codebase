import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type UpdateMemberBiometricVerificationData = {
  memberId: string;
  biometricVerificationId: string;
};

type UpdateMemberBiometricVerificationParams = {
  orgId: string;
};

export const useUpdateMemberBiometricVerificationMutation = ({
  orgId,
}: UpdateMemberBiometricVerificationParams) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UpdateMemberBiometricVerificationData) => {
      const response = await axios.patch(
        `/organizations/${orgId}/members/${data.memberId}/biometric-verification`,
        { biometricVerificationId: data.biometricVerificationId }
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate the current member query to refetch updated data
      queryClient.invalidateQueries({
        queryKey: ["current-member", orgId],
      });
    },
  });
};

