import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type Member = {
  id: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  permissionSets: Array<{
    id: string;
    name: string;
    description: string;
  }>;
  isActive: boolean;
  joinedAt: string;
};

type MembersResponse = {
  data: Member[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

type UseMembersQueryParams = {
  orgId: string;
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  permissionSetId?: string;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
  enabled?: boolean;
};

export const useMembersQuery = ({
  orgId,
  page = 1,
  limit = 10,
  search,
  isActive,
  permissionSetId,
  sortBy = "joinedAt",
  sortOrder = "DESC",
  enabled = true,
}: UseMembersQueryParams) => {
  const axios = useAxios();

  return useQuery<MembersResponse, Error>({
    queryKey: [
      "organizations",
      orgId,
      "members",
      page,
      limit,
      search,
      isActive,
      permissionSetId,
      sortBy,
      sortOrder,
    ],
    queryFn: async () => {
      const params: Record<string, string | number | boolean> = {
        page,
        limit,
        sortBy,
        sortOrder,
      };

      if (search) params.search = search;
      if (isActive !== undefined) params.isActive = isActive;
      if (permissionSetId) params.permissionSetId = permissionSetId;

      const response = await axios.get(`/organizations/${orgId}/members`, {
        params,
      });
      return response.data;
    },
    enabled: enabled && !!orgId,
  });
};
