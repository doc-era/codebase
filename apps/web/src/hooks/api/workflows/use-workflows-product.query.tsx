import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

type UseWorkflowsProductQueryParams = {
  orgId: string;
  enabled?: boolean;
};

type WorkflowsProductResponse = {
  isActive: boolean;
};

export const useWorkflowsProductQuery = ({
  orgId,
  enabled = true,
}: UseWorkflowsProductQueryParams) => {
  const axios = useAxios();

  return useQuery<WorkflowsProductResponse, Error>({
    queryKey: ["organizations", orgId, "products", "document-workflows"],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${orgId}/products/document-workflows/check`
      );
      return response.data;
    },
    enabled: enabled && !!orgId,
    // Cache for 5 minutes
    staleTime: 5 * 60 * 1000,
  });
};
