import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import {
  SearchDocumentsResponse,
  SearchDocumentsParams,
} from "@/types/document";

interface UseSearchDocumentsQueryProps extends SearchDocumentsParams {
  organizationId: string;
  enabled?: boolean;
}

export const useSearchDocumentsQuery = ({
  organizationId,
  enabled = true,
  ...params
}: UseSearchDocumentsQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["organizations", organizationId, "documents", "search", params],
    queryFn: async () => {
      const response = await axios.get<SearchDocumentsResponse>(
        `/organizations/${organizationId}/documents/search`,
        // Repeated keys (departmentIds=a&departmentIds=b), which the API's
        // query parser reads as an array; axios' default departmentIds[]=…
        // would not be.
        { params, paramsSerializer: { indexes: null } }
      );
      return response.data;
    },
    enabled:
      enabled && !!organizationId && !!params.query && params.query.length >= 3,
  });
};
