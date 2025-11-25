import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { DocumentVersion } from "@/types/document";

interface UseListDocumentVersionsQueryProps {
  organizationId: string;
  documentId: string;
  enabled?: boolean;
}

interface ListDocumentVersionsResponse {
  versions: DocumentVersion[];
}

export const useListDocumentVersionsQuery = ({
  organizationId,
  documentId,
  enabled = true,
}: UseListDocumentVersionsQueryProps) => {
  const axios = useAxios();

  return useQuery<ListDocumentVersionsResponse>({
    queryKey: [
      "organizations",
      organizationId,
      "documents",
      documentId,
      "versions",
    ],
    queryFn: async () => {
      const response = await axios.get<ListDocumentVersionsResponse>(
        `/organizations/${organizationId}/documents/${documentId}/versions`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!documentId,
  });
};
