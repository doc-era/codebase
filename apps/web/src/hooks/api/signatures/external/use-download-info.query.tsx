import { useQuery } from "@tanstack/react-query";
import { usePublicAxios } from "../../usePublicAxios";

interface DownloadInfo {
  documentName: string;
  organizationName: string;
  signerName: string;
  signerEmail: string;
}

export const useDownloadInfo = (token: string) => {
  const axios = usePublicAxios();

  return useQuery({
    queryKey: ["download-info", token],
    queryFn: async () => {
      const response = await axios.get<DownloadInfo>(
        `/public/download/${token}/info`
      );
      return response.data;
    },
    enabled: !!token,
    retry: false,
  });
};








