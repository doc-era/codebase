import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type ServiceFlowsQueryParams = {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
  isActive?: boolean;
};

export type ServiceFlow = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type ServiceFlowsListResponse = {
  data: ServiceFlow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export const useServiceFlowsListQuery = (
  organizationId: string,
  params: ServiceFlowsQueryParams = {}
) => {
  const axios = useAxios();

  return useQuery<ServiceFlowsListResponse, Error>({
    queryKey: ["service-flows", "list", organizationId, params],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/customers/service-flows`,
        { params }
      );
      return response.data;
    },
    enabled: !!organizationId,
  });
};

