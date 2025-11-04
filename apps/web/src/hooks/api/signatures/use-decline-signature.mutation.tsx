import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DeclineSignatureDto } from "@/types/signature";
import { toast } from "sonner";
import { usePublicAxios } from "../usePublicAxios";
import { AxiosError } from "axios";

interface UseDeclineSignatureMutationProps {
  requestId: string;
  signerId: string;
  onSuccess?: () => void;
}

export const useDeclineSignatureMutation = ({
  requestId,
  signerId,
  onSuccess: onSuccessCallback,
}: UseDeclineSignatureMutationProps) => {
  const queryClient = useQueryClient();
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async (data: DeclineSignatureDto) => {
      const response = await axios.post(
        `/signature-requests/${requestId}/signers/${signerId}/decline`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["signature-requests", requestId],
      });
      toast.success("Assinatura recusada");
      onSuccessCallback?.();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Erro ao recusar assinatura");
    },
  });
};

