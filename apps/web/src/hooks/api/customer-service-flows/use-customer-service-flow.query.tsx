import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type CustomerServiceFlowStepStatus = 'not_started' | 'current' | 'completed';

export type CustomerServiceFlowStep = {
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
    isUploaded: boolean;
    uploadedDocumentId?: string;
    uploadedVersionId?: string;
  }>;
  status: CustomerServiceFlowStepStatus;
};

export type CustomerServiceFlowDetail = {
  id: string;
  customerId: string;
  serviceFlowId: string;
  name: string;
  currentStepId: string | null;
  folderId?: string | null;
  serviceFlow: {
    id: string;
    name: string;
    description: string | null;
    steps: CustomerServiceFlowStep[];
  };
  createdAt: string;
  updatedAt: string;
};

export const useCustomerServiceFlowQuery = (
  organizationId: string,
  customerId: string,
  customerServiceFlowId: string
) => {
  const axios = useAxios();

  return useQuery<CustomerServiceFlowDetail, Error>({
    queryKey: ["customer-service-flow", organizationId, customerId, customerServiceFlowId],
    queryFn: async () => {
      const response = await axios.get<CustomerServiceFlowDetail>(
        `/organizations/${organizationId}/customers/${customerId}/service-flows/${customerServiceFlowId}`
      );
      return response.data;
    },
    enabled: !!organizationId && !!customerId && !!customerServiceFlowId,
  });
};

