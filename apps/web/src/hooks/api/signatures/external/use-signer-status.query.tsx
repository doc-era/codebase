import { useQuery } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";

interface SignerStatusResponse {
  id: string;
  signatureRequestId: string;
  name: string;
  email: string;
  status: "pending" | "signed" | "declined";
  biometricVerificationId: string | null;
  signedAt: string | null;
  declinedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface UseSignerStatusQueryProps {
  token: string;
  enabled?: boolean;
}

export const useSignerStatusQuery = ({
  token,
  enabled = true,
}: UseSignerStatusQueryProps) => {
  const axios = usePublicAxios();

  return useQuery({
    queryKey: ["signer-status", token],
    queryFn: async () => {
      const response = await axios.get<SignerStatusResponse>(
        `/external-signatures/${token}/status`
      );
      return response.data;
    },
    enabled: enabled && !!token,
    staleTime: 30000, // 30 seconds
    retry: 2,
  });
};

