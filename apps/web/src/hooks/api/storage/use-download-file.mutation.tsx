import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface SignedUrlResponse {
  url: string;
  expiresIn: number;
}

export const useDownloadFileMutation = () => {
  const axios = useAxios();

  return useMutation({
    mutationFn: async (storageFileId: string): Promise<SignedUrlResponse> => {
      const response = await axios.get<SignedUrlResponse>(
        `/storage/signed-url/${storageFileId}`
      );
      return response.data;
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao fazer download do arquivo"
      );
    },
  });
};
