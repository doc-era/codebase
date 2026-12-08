import { useMutation } from "@tanstack/react-query";
import { usePublicAxios } from "../usePublicAxios";
import { useAxios } from "../useAxios";

/**
 * A verification is bound to who it is generated for: an external signer
 * (identified by their signing link token, public endpoint) or the signed-in
 * user's membership in an organization (authenticated endpoint).
 */
type GenerateVerificationTokenData =
  | { signerToken: string; context?: string }
  | { organizationId: string; context?: string };

type GenerateVerificationTokenResponse = {
  token: string;
  qrCodeDataUrl: string;
  expiresAt: string;
};

export const useGenerateVerificationTokenMutation = () => {
  const publicAxios = usePublicAxios();
  const axios = useAxios();

  return useMutation<
    GenerateVerificationTokenResponse,
    Error,
    GenerateVerificationTokenData
  >({
    mutationFn: async (data: GenerateVerificationTokenData) => {
      const response =
        "signerToken" in data
          ? await publicAxios.post("/biometric-verification/generate", data)
          : await axios.post("/biometric-verification/generate/member", data);
      return response.data;
    },
  });
};
