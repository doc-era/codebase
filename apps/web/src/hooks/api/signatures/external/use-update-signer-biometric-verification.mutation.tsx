import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import { AxiosError } from "axios";

interface UpdateSignerBiometricVerificationParams {
  token: string;
  biometricVerificationId: string;
}

interface UpdateSignerBiometricVerificationResponse {
  success: boolean;
  signerId: string;
  biometricVerificationId: string;
}

export const useUpdateSignerBiometricVerificationMutation = ({
  token,
  onSuccess,
  onError,
}: {
  token: string;
  onSuccess?: (data: UpdateSignerBiometricVerificationResponse) => void;
  onError?: (error: AxiosError<{ message?: string }>) => void;
}) => {
  const axios = usePublicAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      biometricVerificationId,
    }: Omit<UpdateSignerBiometricVerificationParams, "token">) => {
      const response =
        await axios.patch<UpdateSignerBiometricVerificationResponse>(
          `/external-signatures/${token}/biometric-verification`,
          { biometricVerificationId }
        );
      return response.data;
    },
    onSuccess: (data) => {
      // Invalidate signer status query to refetch with updated data
      queryClient.invalidateQueries({ queryKey: ["signer-status", token] });
      onSuccess?.(data);
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      onError?.(error);
    },
  });
};

