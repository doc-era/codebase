import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type CustomerServiceFlowsQueryParams = {
  page?: number;
  limit?: number;
};

export type CustomerServiceFlowListItem = {
  id: string;
  customerId: string;
  serviceFlowId: string;
  name: string;
  currentStepId: string | null;
  serviceFlow: {
    id: string;
    name: string;
    description: string | null;
  };
  currentStep: {
    id: string;
    name: string;
  } | null;
  createdAt: string;
  updatedAt: string;
};

type CustomerServiceFlowsListResponse = {
  data: CustomerServiceFlowListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export const useCustomerServiceFlowsListQuery = (
  organizationId: string,
  customerId: string,
  params: CustomerServiceFlowsQueryParams = {}
) => {
  const axios = useAxios();

  return useQuery<CustomerServiceFlowsListResponse, Error>({
    queryKey: ["customer-service-flows", "list", organizationId, customerId, params],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/customers/${customerId}/service-flows`,
        { params }
      );
      return response.data;
    },
    enabled: !!organizationId && !!customerId,
  });
};

