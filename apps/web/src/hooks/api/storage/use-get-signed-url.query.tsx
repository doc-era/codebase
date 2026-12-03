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
        `/storage/signed-url/${storageFileId}`,
        { params: { purpose: "view" } }
      );
      return response.data;
    },
    enabled: enabled && !!storageFileId,
    // Ask again each time a file is opened: every opening is recorded in the
    // audit log, and the link is only valid for 15 minutes anyway.
    staleTime: 0,
    gcTime: 0,
    // ...but not again just because the window regained focus.
    refetchOnWindowFocus: false,
  });
};
