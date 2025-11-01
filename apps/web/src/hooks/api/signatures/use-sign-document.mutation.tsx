import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SignDocumentDto } from "@/types/signature";
import { toast } from "sonner";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseSignDocumentMutationProps {
  organizationId: string;
  signatureRequestId: string;
  signerId: string;
  onSuccess?: () => void;
}

export const useSignDocumentMutation = ({
  organizationId,
  signatureRequestId,
  signerId,
  onSuccess: onSuccessCallback,
}: UseSignDocumentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: SignDocumentDto) => {
      const response = await axios.post(
        `/organizations/${organizationId}/signature-requests/${signatureRequestId}/signers/${signerId}/sign`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate all signature request queries
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-requests"],
      });
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "signature-requests",
          signatureRequestId,
        ],
      });
      toast.success("Documento assinado com sucesso");
      onSuccessCallback?.();
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(error.response?.data?.message || "Erro ao assinar documento");
    },
  });
};
