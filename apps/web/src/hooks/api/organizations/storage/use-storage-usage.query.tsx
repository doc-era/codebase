import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";

interface StorageUsageResponse {
  organizationId: string;
  storageBytes: number;
  storageGB: number;
  fileCount: number;
  lastSyncAt: string;
}

export function useStorageUsageQuery(orgId: string) {
  const axios = useAxios();

  return useQuery<StorageUsageResponse, Error>({
    queryKey: ["organizations", orgId, "storageUsage"],
    queryFn: async () => {
      const response = await axios.get<StorageUsageResponse>(
        `/organizations/${orgId}/storage/usage`
      );
      return response.data;
    },
    enabled: !!orgId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });
}
