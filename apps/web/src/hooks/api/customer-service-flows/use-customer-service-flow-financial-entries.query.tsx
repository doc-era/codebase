import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type CustomerServiceFlowFinancialEntry = {
  id: string;
  type: string;
  amount: string;
  currency: string;
  entryDate: string;
  description: string | null;
  reference: string | null;
  createdAt: string;
  updatedAt: string;
};

export const useCustomerServiceFlowFinancialEntriesQuery = (
  organizationId: string,
  customerId: string,
  customerServiceFlowId: string
) => {
  const axios = useAxios();

  return useQuery<CustomerServiceFlowFinancialEntry[], Error>({
    queryKey: [
      "customer-service-flow-financial-entries",
      organizationId,
      customerId,
      customerServiceFlowId,
    ],
    queryFn: async () => {
      const response = await axios.get<CustomerServiceFlowFinancialEntry[]>(
        `/organizations/${organizationId}/customers/${customerId}/service-flows/${customerServiceFlowId}/financial-entries`
      );
      return response.data;
    },
    enabled:
      !!organizationId && !!customerId && !!customerServiceFlowId,
  });
};
