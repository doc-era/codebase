import { useQuery } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";
import type { Locale } from "@doc-era/i18n";

interface SignatureInfoResponse {
  signerName: string;
  documentName: string;
  organizationName: string;
  organizationId: string;
  requesterName: string;
  status: "pending" | "signed" | "declined";
  expiresAt: string | null;
  message: string | null;
  language: Locale;
}

interface UseSignatureInfoProps {
  token: string;
  enabled?: boolean;
}

export const useSignatureInfo = ({
  token,
  enabled = true,
}: UseSignatureInfoProps) => {
  const axios = usePublicAxios();

  return useQuery({
    queryKey: ["signature-info", token],
    queryFn: async () => {
      const response = await axios.get<SignatureInfoResponse>(
        `/public/sign/${token}/info`
      );
      return response.data;
    },
    enabled: enabled && !!token,
    staleTime: 60000, // 1 minute
    retry: 2,
  });
};
