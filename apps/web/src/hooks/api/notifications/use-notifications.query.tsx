"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import {
  NotificationListResponse,
  NotificationSeverity,
} from "@/types/notification";

interface UseNotificationsQueryProps {
  organizationId: string;
  page?: number;
  limit?: number;
  isRead?: boolean;
  severity?: NotificationSeverity;
  enabled?: boolean;
}

export function useNotificationsQuery({
  organizationId,
  page = 1,
  limit = 10,
  isRead,
  severity,
  enabled = true,
}: UseNotificationsQueryProps) {
  const axios = useAxios();

  return useQuery<NotificationListResponse>({
    queryKey: [
      "organizations",
      organizationId,
      "notifications",
      { page, limit, isRead, severity },
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append("page", page.toString());
      params.append("limit", limit.toString());

      if (isRead !== undefined) {
        params.append("isRead", isRead.toString());
      }

      if (severity) {
        params.append("severity", severity);
      }

      const response = await axios.get(
        `/organizations/${organizationId}/notifications?${params.toString()}`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
    refetchInterval: 30000, // Poll every 30 seconds
    staleTime: 25000, // Consider data stale after 25 seconds
  });
}
