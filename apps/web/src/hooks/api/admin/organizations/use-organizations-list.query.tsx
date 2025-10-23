import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";

type OrganizationsQueryParams = {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
  isActive?: boolean;
};

type Organization = {
  id: string;
  name: string;
  isActive: boolean;
  memberCount: number;
  subscription?: {
    id: string;
    status: string;
    product: {
      id: string;
      name: string;
    };
  };
  createdAt: string;
  updatedAt: string;
};

type OrganizationsListResponse = {
  data: Organization[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export const useOrganizationsListQuery = (
  params: OrganizationsQueryParams = {}
) => {
  const axios = useAdminAxios();

  return useQuery<OrganizationsListResponse, Error>({
    queryKey: ["admin", "organizations", "list", params],
    queryFn: async () => {
      const response = await axios.get("/admin/organizations", { params });
      return response.data;
    },
  });
};
