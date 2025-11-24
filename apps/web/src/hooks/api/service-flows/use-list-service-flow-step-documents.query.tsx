import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type ServiceFlowStepDocument = {
  id: string;
  name: string;
  isRequired: boolean;
  createdAt: string;
  updatedAt: string;
};

interface UseListServiceFlowStepDocumentsQueryProps {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  enabled?: boolean;
}

export const useListServiceFlowStepDocumentsQuery = ({
  organizationId,
  serviceFlowId,
  stepId,
  enabled = true,
}: UseListServiceFlowStepDocumentsQueryProps) => {
  const axios = useAxios();

  return useQuery<{ data: ServiceFlowStepDocument[] }, Error>({
    queryKey: [
      "service-flows",
      "step-documents",
      organizationId,
      serviceFlowId,
      stepId,
    ],
    queryFn: async () => {
      const response = await axios.get<{ data: ServiceFlowStepDocument[] }>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}/steps/${stepId}/documents`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!serviceFlowId && !!stepId,
  });
};

