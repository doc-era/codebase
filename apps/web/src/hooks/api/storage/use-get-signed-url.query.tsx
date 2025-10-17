import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

interface UseGetSignedUrlProps {
  storageFileId: string;
  enabled?: boolean;
}

interface SignedUrlResponse {
  url: string;
  expiresIn: number;
}

export const useGetSignedUrl = ({
  storageFileId,
  enabled = true,
}: UseGetSignedUrlProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: ["storage", "signed-url", storageFileId],
    queryFn: async () => {
      const response = await axios.get<SignedUrlResponse>(
        `/storage/signed-url/${storageFileId}`
      );
      return response.data;
    },
    enabled: enabled && !!storageFileId,
    staleTime: 600000, // 10 minutes
  });
};
