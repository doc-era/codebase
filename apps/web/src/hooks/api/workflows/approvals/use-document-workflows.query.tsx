import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { ApprovalWorkflow } from "../../../../types/approval-workflows";

type UseDocumentWorkflowsQueryParams = {
  orgId: string;
  documentId: string;
  enabled?: boolean;
};

export const useDocumentWorkflowsQuery = ({
  orgId,
  documentId,
  enabled = true,
}: UseDocumentWorkflowsQueryParams) => {
  const axios = useAxios();

  return useQuery<ApprovalWorkflow[], Error>({
    queryKey: [
      "organizations",
      orgId,
      "documents",
      documentId,
      "approval-workflows",
    ],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${orgId}/documents/${documentId}/approval-workflows`
      );
      return response.data;
    },
    enabled: enabled && !!orgId && !!documentId,
  });
};
