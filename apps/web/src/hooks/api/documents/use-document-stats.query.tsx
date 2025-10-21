import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";

interface DocumentStatsQueryProps {
  organizationId: string;
  documentId: string;
  enabled?: boolean;
}

interface DocumentStats {
  versionsCount: number;
  totalSizeBytes: number;
}

export const useDocumentStatsQuery = ({
  organizationId,
  documentId,
  enabled = true,
}: DocumentStatsQueryProps) => {
  const axios = useAxios();

  return useQuery<DocumentStats>({
    queryKey: ["documents", "stats", organizationId, documentId],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/documents/${documentId}/stats`
      );
      return response.data;
    },
    enabled,
  });
};
