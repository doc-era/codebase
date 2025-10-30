import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import {
  ApprovalPolicy,
  ListApprovalPoliciesQuery,
} from "../../../../types/approval-workflows";

type UseListApprovalPoliciesQueryParams = ListApprovalPoliciesQuery & {
  orgId: string;
  enabled?: boolean;
};

type ListApprovalPoliciesResponse = {
  policies: ApprovalPolicy[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export const useListApprovalPoliciesQuery = ({
  orgId,
  search,
  isActive,
  page = 1,
  limit = 10,
  enabled = true,
}: UseListApprovalPoliciesQueryParams) => {
  const axios = useAxios();

  return useQuery<ListApprovalPoliciesResponse, Error>({
    queryKey: [
      "organizations",
      orgId,
      "approval-policies",
      search,
      isActive,
      page,
      limit,
    ],
    queryFn: async () => {
      const params: Record<string, string | number | boolean> = {
        page,
        limit,
      };

      if (search) params.search = search;
      if (isActive !== undefined) params.isActive = isActive;

      const response = await axios.get(
        `/organizations/${orgId}/approval-policies`,
        {
          params,
        }
      );
      return response.data;
    },
    enabled: enabled && !!orgId,
  });
};
