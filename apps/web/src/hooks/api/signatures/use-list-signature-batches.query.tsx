import { useQuery } from "@tanstack/react-query";
import { SignatureBatch } from "@/types/signature";
import { useAxios } from "../useAxios";

interface UseListSignatureBatchesQueryProps {
  organizationId: string;
  page?: number;
  limit?: number;
  status?: "pending" | "in_progress" | "completed" | "cancelled";
  enabled?: boolean;
}

interface ListSignatureBatchesResponse {
  batches: SignatureBatch[];
  total: number;
  page: number;
  totalPages: number;
}

export const useListSignatureBatchesQuery = ({
  organizationId,
  page = 1,
  limit = 20,
  status,
  enabled = true,
}: UseListSignatureBatchesQueryProps) => {
  const axios = useAxios();

  return useQuery<ListSignatureBatchesResponse>({
    queryKey: [
      "organizations",
      organizationId,
      "signature-batches",
      { page, limit, status },
    ],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/signature-batches`,
        {
          params: { page, limit, status },
        }
      );
      return response.data;
    },
    enabled,
  });
};

