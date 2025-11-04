import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { SignatureRequest } from "@/types/signature";

interface UseSignatureRequestQueryProps {
  organizationId: string;
  requestId: string;
  enabled?: boolean;
}

export const useSignatureRequestQuery = ({
  organizationId,
  requestId,
  enabled = true,
}: UseSignatureRequestQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["organizations", organizationId, "signature-requests", requestId],
    queryFn: async () => {
      const response = await axios.get<SignatureRequest>(
        `/organizations/${organizationId}/signature-requests/${requestId}`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!requestId,
  });
};

