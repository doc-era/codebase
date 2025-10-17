import { useQuery } from "@tanstack/react-query";
import { DocumentVersion } from "@/types/document";
import { useAxios } from "../useAxios";

interface UseDocumentVersionsQueryProps {
  organizationId: string;
  documentId: string;
  enabled?: boolean;
}

interface DocumentVersionsResponse {
  versions: DocumentVersion[];
}

export const useDocumentVersionsQuery = ({
  organizationId,
  documentId,
  enabled = true,
}: UseDocumentVersionsQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: [
      "organizations",
      organizationId,
      "documents",
      documentId,
      "versions",
    ],
    queryFn: async () => {
      const response = await axios.get<DocumentVersionsResponse>(
        `/organizations/${organizationId}/documents/${documentId}/versions`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!documentId,
  });
};
