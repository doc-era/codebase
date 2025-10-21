import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";

interface FolderStatsResponse {
  foldersCount: number;
  documentsCount: number;
}

interface UseFolderStatsQueryProps {
  organizationId: string;
  folderId: string;
  enabled?: boolean;
}

export const useFolderStatsQuery = ({
  organizationId,
  folderId,
  enabled = true,
}: UseFolderStatsQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["folders", "stats", organizationId, folderId],
    queryFn: async () => {
      const response = await axios.get<FolderStatsResponse>(
        `/organizations/${organizationId}/folders/${folderId}/stats`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!folderId,
  });
};
