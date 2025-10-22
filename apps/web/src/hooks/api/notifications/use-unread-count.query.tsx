"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { UnreadCountResponse } from "@/types/notification";

interface UseUnreadCountQueryProps {
  organizationId: string;
  enabled?: boolean;
}

export function useUnreadCountQuery({
  organizationId,
  enabled = true,
}: UseUnreadCountQueryProps) {
  const axios = useAxios();

  return useQuery<UnreadCountResponse>({
    queryKey: [
      "organizations",
      organizationId,
      "notifications",
      "unread-count",
    ],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/notifications/unread-count`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
    refetchInterval: 30000, // Poll every 30 seconds
    staleTime: 25000, // Consider data stale after 25 seconds
  });
}
