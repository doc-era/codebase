"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { DateNotification } from "@/types/document";

interface ListDateNotificationsResponse {
  notifications: DateNotification[];
}

export function useListDateNotificationsQuery({
  organizationId,
  documentId,
  dateId,
  enabled = true,
}: {
  organizationId: string;
  documentId: string;
  dateId: string;
  enabled?: boolean;
}) {
  const axios = useAxios();

  return useQuery<ListDateNotificationsResponse>({
    queryKey: ["date-notifications", organizationId, documentId, dateId],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/documents/${documentId}/dates/${dateId}/notifications`
      );
      return response.data;
    },
    enabled,
  });
}
