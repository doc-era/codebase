import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateSignatureBatchDto } from "@/types/signature";
import { toast } from "sonner";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseCreateSignatureBatchMutationProps {
  organizationId: string;
}

export const useCreateSignatureBatchMutation = ({
  organizationId,
}: UseCreateSignatureBatchMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: CreateSignatureBatchDto) => {
      const response = await axios.post(
        `/organizations/${organizationId}/signature-batches`,
        data
      );
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-requests"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-batches"],
      });
      toast.success(
        `${data.signatureRequests.length} solicitações de assinatura criadas com sucesso!`
      );
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          "Erro ao criar lote de solicitações de assinatura"
      );
    },
  });
};

