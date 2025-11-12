import { useQuery } from "@tanstack/react-query";
import { usePublicAxios } from "../usePublicAxios";

type VerificationStatus = "pending" | "completed" | "expired" | "failed";

type VerificationStatusResponse = {
  id: string;
  status: VerificationStatus;
  isMatch: boolean | null;
  similarityScore: number | null;
  confidenceScore: number | null;
  usedAt: string | null;
  expiresAt: string;
  isExpired: boolean;
  createdAt: string;
};

export const useVerificationStatusQuery = (
  token: string,
  enabled: boolean = true
) => {
  const axios = usePublicAxios();

  return useQuery<VerificationStatusResponse>({
    queryKey: ["biometric-verification-status", token],
    queryFn: async () => {
      const response = await axios.get(
        `/biometric-verification/status/${token}`
      );
      return response.data;
    },
    enabled: enabled && !!token,
    refetchInterval: (query) => {
      // Stop refetching if status is no longer pending
      if (query.state.data?.status && query.state.data.status !== "pending") {
        return false;
      }
      // Poll every 3 seconds while pending
      return 3000;
    },
  });
};
