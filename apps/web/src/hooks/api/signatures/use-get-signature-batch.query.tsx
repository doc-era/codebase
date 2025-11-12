import { useQuery } from "@tanstack/react-query";
import { SignatureBatchDetail } from "@/types/signature";
import { useAxios } from "../useAxios";

interface UseGetSignatureBatchQueryProps {
  organizationId: string;
  batchId: string;
  enabled?: boolean;
}

export const useGetSignatureBatchQuery = ({
  organizationId,
  batchId,
  enabled = true,
}: UseGetSignatureBatchQueryProps) => {
  const axios = useAxios();

  return useQuery<SignatureBatchDetail>({
    queryKey: ["organizations", organizationId, "signature-batches", batchId],
    queryFn: async () => {
      const response = await axios.get(
        `/organizations/${organizationId}/signature-batches/${batchId}`
      );
      return response.data;
    },
    enabled: enabled && !!batchId,
  });
};

