import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../usePublicAxios";

type GenerateVerificationTokenData = {
  organizationId?: string;
  context?: string;
};

type GenerateVerificationTokenResponse = {
  token: string;
  qrCodeDataUrl: string;
  expiresAt: string;
};

export const useGenerateVerificationTokenMutation = () => {
  const axios = usePublicAxios();

  return useMutation<
    GenerateVerificationTokenResponse,
    Error,
    GenerateVerificationTokenData
  >({
    mutationFn: async (data: GenerateVerificationTokenData) => {
      const response = await axios.post(
        "/biometric-verification/generate",
        data
      );
      return response.data;
    },
  });
};

