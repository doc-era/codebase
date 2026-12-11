import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";

interface TrashItem {
  id: string;
  /** Null for versions: label them from `versionNumber`. */
  name: string | null;
  type: "document" | "folder" | "version";
  deletedAt: string;
  deletedBy: {
    id: string;
    name: string;
  };
  daysUntilPermanentDelete: number;
  path?: string;
  documentName?: string;
  versionNumber?: number;
}

interface TrashResponse {
  items: TrashItem[];
  total: number;
  page: number;
  totalPages: number;
}

interface UseTrashQueryProps {
  organizationId: string;
  page?: number;
  limit?: number;
  type?: "document" | "folder" | "version" | "all";
}

export const buildTrashQueryKey = (
  organizationId: string,
  page?: number,
  limit?: number,
  type?: string
) => ["trash", organizationId, page, limit, type];

export const useTrashQuery = ({
  organizationId,
  page = 1,
  limit = 20,
  type = "all",
}: UseTrashQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: buildTrashQueryKey(organizationId, page, limit, type),
    queryFn: async (): Promise<TrashResponse> => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        type,
      });

      const response = await axios.get(
        `/organizations/${organizationId}/trash?${params.toString()}`
      );
      return response.data;
    },
    enabled: !!organizationId,
  });
};
