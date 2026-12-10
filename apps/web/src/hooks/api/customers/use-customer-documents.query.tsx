import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type CustomerDocument = {
  id: string;
  documentId: string;
  documentName: string;
  linkedAt: string;
  visibleInPortal: boolean;
  portalVersionId: string | null;
  latestVersionId: string | null;
  portalOutdated: boolean;
};

type CustomerDocumentsResponse = {
  data: CustomerDocument[];
};

export const useCustomerDocumentsQuery = (
  organizationId: string,
  customerId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<CustomerDocumentsResponse, Error>({
    queryKey: ["customers", organizationId, customerId, "documents"],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/customers/${customerId}/documents`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!customerId,
  });
};
