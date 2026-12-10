import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type ServiceFlowStep = {
  id: string;
  name: string;
  description: string | null;
  lexorank: string;
  isActive: boolean;
  dependencies: Array<{
    id: string;
    dependsOnStepId: string;
  }>;
  documents: Array<{
    id: string;
    name: string;
    isRequired: boolean;
  }>;
};

export type ServiceFlowDetail = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  isActive: boolean;
  folderTemplate: string[];
  steps: ServiceFlowStep[];
  createdAt: string;
  updatedAt: string;
};

export const useServiceFlowQuery = (
  organizationId: string,
  serviceFlowId: string,
  options?: { enabled?: boolean }
) => {
  const axios = useAxios();

  return useQuery<ServiceFlowDetail, Error>({
    queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
    queryFn: async () => {
      const response = await axios.get<ServiceFlowDetail>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}`
      );
      return response.data;
    },
    enabled: (options?.enabled !== false) && !!organizationId && !!serviceFlowId,
  });
};

