import { useQuery } from "@tanstack/react-query";
import { ListDepartmentsResponse } from "@/types/department";
import { useAxios } from "@/hooks/api/useAxios";

interface UseListDepartmentsQueryProps {
  organizationId: string;
  page?: number;
  limit?: number;
  search?: string;
  enabled?: boolean;
}

export const useListDepartmentsQuery = ({
  organizationId,
  page = 1,
  limit = 20,
  search,
  enabled = true,
}: UseListDepartmentsQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["departments", "list", organizationId, page, limit, search],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append("page", page.toString());
      params.append("limit", limit.toString());
      if (search) {
        params.append("search", search);
      }

      const response = await axios.get<ListDepartmentsResponse>(
        `/organizations/${organizationId}/departments?${params.toString()}`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};
