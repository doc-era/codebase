import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CreateSignatureRequestDto } from "@/types/signature";
import { toast } from "sonner";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";

interface UseCreateSignatureRequestMutationProps {
  organizationId: string;
}

export const useCreateSignatureRequestMutation = ({
  organizationId,
}: UseCreateSignatureRequestMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: CreateSignatureRequestDto) => {
      const response = await axios.post(
        `/organizations/${organizationId}/signature-requests`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "signature-requests"],
      });
      toast.success("Solicitação de assinatura criada com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message ||
          "Erro ao criar solicitação de assinatura"
      );
    },
  });
};

