import { useQuery } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";

type AdminsQueryParams = {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
  isActive?: boolean;
};

type Admin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type AdminsListResponse = {
  data: Admin[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export const useAdminsListQuery = (params: AdminsQueryParams = {}) => {
  const axios = useAdminAxios();

  return useQuery<AdminsListResponse, Error>({
    queryKey: ["admin", "admins", "list", params],
    queryFn: async () => {
      const response = await axios.get("/admin/admins", { params });
      return response.data;
    },
  });
};
