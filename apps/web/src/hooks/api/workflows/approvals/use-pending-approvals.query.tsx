import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import {
  ListPendingApprovalsQuery,
  ListPendingApprovalsResponse,
} from "../../../../types/approval-workflows";

type UsePendingApprovalsQueryParams = ListPendingApprovalsQuery & {
  orgId: string;
  enabled?: boolean;
};

export const usePendingApprovalsQuery = ({
  orgId,
  page = 1,
  limit = 10,
  enabled = true,
}: UsePendingApprovalsQueryParams) => {
  const axios = useAxios();

  return useQuery<ListPendingApprovalsResponse, Error>({
    queryKey: [
      "organizations",
      orgId,
      "approval-workflows",
      "pending",
      page,
      limit,
    ],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${orgId}/approval-workflows/pending`,
        {
          params: { page, limit },
        }
      );
      return response.data;
    },
    enabled: enabled && !!orgId,
  });
};
