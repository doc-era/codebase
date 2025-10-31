import { useQuery } from "@tanstack/react-query";
import { DocumentDocumentType } from "@/types/document";
import { useAxios } from "../../useAxios";

interface UseDocumentTypesQueryProps {
  organizationId: string;
  documentId: string;
  enabled?: boolean;
}

interface DocumentTypesResponse {
  documentTypes: DocumentDocumentType[];
}

export const useDocumentTypesQuery = ({
  organizationId,
  documentId,
  enabled = true,
}: UseDocumentTypesQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: [
      "organizations",
      organizationId,
      "documents",
      documentId,
      "types",
    ],
    enabled: Boolean(organizationId) && Boolean(documentId) && enabled,
    queryFn: async () => {
      const response = await axios.get<DocumentTypesResponse>(
        `/organizations/${organizationId}/documents/${documentId}/types`
      );
      return response.data;
    },
  });
};
