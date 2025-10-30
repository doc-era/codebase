import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { ApprovalPolicy } from "../../../../types/approval-workflows";

type UseGetApprovalPolicyQueryParams = {
  orgId: string;
  policyId: string;
  enabled?: boolean;
};

export const useGetApprovalPolicyQuery = ({
  orgId,
  policyId,
  enabled = true,
}: UseGetApprovalPolicyQueryParams) => {
  const axios = useAxios();

  return useQuery<ApprovalPolicy, Error>({
    queryKey: ["organizations", orgId, "approval-policies", policyId],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${orgId}/approval-policies/${policyId}`
      );
      return response.data;
    },
    enabled: enabled && !!orgId && !!policyId,
  });
};
