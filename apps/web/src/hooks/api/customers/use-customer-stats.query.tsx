import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type CustomerStatsResponse = {
  total: number;
  active: number;
  inactive: number;
  withDocuments: number;
  withoutDocuments: number;
};

export const useCustomerStatsQuery = (
  organizationId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<CustomerStatsResponse, Error>({
    queryKey: ["customers", "stats", organizationId],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/customers/stats`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};

