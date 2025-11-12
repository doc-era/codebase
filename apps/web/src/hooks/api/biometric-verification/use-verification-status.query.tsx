import { useQuery } from "@tanstack/react-query";
import { usePublicAxios } from "../usePublicAxios";

type VerificationStatus =
  | "pending"
  | "completed"
  | "expired"
  | "failed";

type VerificationStatusResponse = {
  status: VerificationStatus;
  isMatch: boolean | null;
  similarityScore: number | null;
  usedAt: string | null;
  expiresAt: string;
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
        `/biometric-verification/${token}/status`
      );
      return response.data;
    },
    enabled: enabled && !!token,
    refetchInterval: (data) => {
      // Stop refetching if status is no longer pending
      if (data?.status && data.status !== "pending") {
        return false;
      }
      // Poll every 3 seconds while pending
      return 3000;
    },
  });
};

