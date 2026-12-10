import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type DocumentRequestStatus = "pending" | "submitted" | "accepted" | "cancelled";

export type CustomerDocumentRequest = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: DocumentRequestStatus;
  rejectionReason: string | null;
  targetFolder: { id: string; name: string } | null;
  serviceFlow: { id: string; name: string } | null;
  createdAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  files: Array<{ documentId: string; name: string; versionId: string; visibleInPortal: boolean }>;
};

export const buildCustomerDocumentRequestsQueryKey = (organizationId: string, customerId: string) => [
  "customers",
  organizationId,
  customerId,
  "document-requests",
];

export const useCustomerDocumentRequests = (
  organizationId: string,
  customerId: string,
  enabled: boolean = true
) => {
  const axios = useAxios();

  return useQuery<CustomerDocumentRequest[], Error>({
    queryKey: buildCustomerDocumentRequestsQueryKey(organizationId, customerId),
    queryFn: async () => {
      const response = await axios.get<CustomerDocumentRequest[]>(
        `/organizations/${organizationId}/customers/${customerId}/document-requests`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!customerId,
  });
};
