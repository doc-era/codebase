import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DeclineSignatureDto } from "@/types/signature";
import { toast } from "sonner";
import { usePublicAxios } from "../usePublicAxios";
import { AxiosError } from "axios";

interface UseDeclineSignatureMutationProps {
  /** Signer access token (same one used by the other /public/sign/:token routes). */
  token: string;
  onSuccess?: () => void;
}

export const useDeclineSignatureMutation = ({
  token,
  onSuccess: onSuccessCallback,
}: UseDeclineSignatureMutationProps) => {
  const queryClient = useQueryClient();
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async (data: DeclineSignatureDto) => {
      const response = await axios.post(`/public/sign/${token}/decline`, data);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["signature-info", token],
      });
      queryClient.invalidateQueries({
        queryKey: ["signer-status", token],
      });
      toast.success("Assinatura recusada");
      onSuccessCallback?.();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Erro ao recusar assinatura");
    },
  });
};
