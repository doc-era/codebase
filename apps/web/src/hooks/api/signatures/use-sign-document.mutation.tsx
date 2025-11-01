import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SignDocumentDto } from "@/types/signature";
import { toast } from "sonner";
import { usePublicAxios } from "../usePublicAxios";
import { AxiosError } from "axios";

interface UseSignDocumentMutationProps {
  requestId: string;
  signerId: string;
  onSuccess?: () => void;
}

export const useSignDocumentMutation = ({
  requestId,
  signerId,
  onSuccess: onSuccessCallback,
}: UseSignDocumentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = usePublicAxios();

  return useMutation({
    mutationFn: async (data: SignDocumentDto) => {
      const response = await axios.post(
        `/signature-requests/${requestId}/signers/${signerId}/sign`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate all signature request queries
      queryClient.invalidateQueries({
        queryKey: ["signature-requests", requestId],
      });
      toast.success("Documento assinado com sucesso");
      onSuccessCallback?.();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao assinar documento"
      );
    },
  });
};

