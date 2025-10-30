import { useQuery } from "@tanstack/react-query";
import { DocumentType } from "@/types/document";
import { useAxios } from "../../useAxios";

interface UseListDocumentTypesQueryProps {
  organizationId: string;
  search?: string;
  page?: number;
  limit?: number;
}

interface ListDocumentTypesResponse {
  documentTypes: DocumentType[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const useListDocumentTypesQuery = ({
  organizationId,
  search,
  page = 1,
  limit = 10,
}: UseListDocumentTypesQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: [
      "organizations",
      organizationId,
      "document-types",
      { search, page, limit },
    ],
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      params.append("page", page.toString());
      params.append("limit", limit.toString());

      const response = await axios.get<ListDocumentTypesResponse>(
        `/organizations/${organizationId}/document-types?${params.toString()}`
      );
      return response.data;
    },
  });
};
