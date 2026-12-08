import { useQuery } from "@tanstack/react-query";
import { SignedDocumentVersion } from "@/types/signature";
import { useAxios } from "../useAxios";

interface UseSignedDocumentVersionsQueryProps {
  organizationId: string;
  documentId: string;
  enabled?: boolean;
  refetchInterval?: number | false;
}

interface SignedDocumentVersionsResponse {
  data: SignedDocumentVersion[];
}

export const useSignedDocumentVersionsQuery = ({
  organizationId,
  documentId,
  enabled = true,
  refetchInterval = false,
}: UseSignedDocumentVersionsQueryProps) => {
  const axios = useAxios();

  return useQuery<SignedDocumentVersionsResponse>({
    queryKey: ["organizations", organizationId, "documents", documentId, "signed-versions"],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/documents/${documentId}/signed-versions`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!documentId,
    refetchInterval,
  });
};

