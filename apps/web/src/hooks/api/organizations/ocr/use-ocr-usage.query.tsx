import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";

interface OcrUsageResponse {
  organizationId: string;
  totalPages: number;
  documentCount: number;
  lastProcessedAt: string | null;
}

export function useOcrUsageQuery(orgId: string) {
  const axios = useAxios();

  return useQuery<OcrUsageResponse, Error>({
    queryKey: ["organizations", orgId, "ocrUsage"],
    queryFn: async () => {
      const response = await axios.get<OcrUsageResponse>(
        `/organizations/${orgId}/ocr/usage`
      );
      return response.data;
    },
    enabled: !!orgId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchInterval: 5 * 60 * 1000, // Refetch every 5 minutes
  });
}
