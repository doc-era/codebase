"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { Notification } from "@/types/notification";

interface UseNotificationQueryProps {
  organizationId: string;
  notificationId: string;
  enabled?: boolean;
}

export function useNotificationQuery({
  organizationId,
  notificationId,
  enabled = true,
}: UseNotificationQueryProps) {
  const axios = useAxios();

  return useQuery<Notification>({
    queryKey: [
      "organizations",
      organizationId,
      "notifications",
      notificationId,
    ],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/notifications/${notificationId}`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!notificationId,
  });
}
