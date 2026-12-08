import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { SignatureRequestListItem, SignatureRequestStatus } from "@/types/signature";

interface SignatureRequestsResponse {
  data: SignatureRequestListItem[];
  total: number;
  page: number;
  limit: number;
}

interface UseSignatureRequestsQueryProps {
  organizationId: string;
  status?: SignatureRequestStatus;
  documentId?: string;
  page?: number;
  limit?: number;
  enabled?: boolean;
  refetchInterval?: number | false;
}

export const useSignatureRequestsQuery = ({
  organizationId,
  status,
  documentId,
  page = 1,
  limit = 20,
  enabled = true,
  refetchInterval = false,
}: UseSignatureRequestsQueryProps) => {
  const axios = useAxios();

  const params = {
    ...(status && { status }),
    ...(documentId && { documentId }),
    page,
    limit,
  };

  return useQuery({
    queryKey: ["organizations", organizationId, "signature-requests", params],
    queryFn: async () => {
      const response = await axios.get<SignatureRequestsResponse>(
        `/organizations/${organizationId}/signature-requests`,
        { params }
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
    refetchInterval,
  });
};

