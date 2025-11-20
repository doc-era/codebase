import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

interface UseUnlinkDocumentMutationProps {
  organizationId: string;
  customerId: string;
}

export const useUnlinkDocumentMutation = ({
  organizationId,
  customerId,
}: UseUnlinkDocumentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, string>({
    mutationFn: async (documentId: string) => {
      await axios.delete(
        `/organizations/${organizationId}/customers/${customerId}/documents/${documentId}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId, customerId, "documents"],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId, customerId],
      });
      toast.success("Documento desvinculado com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao desvincular documento"
      );
    },
  });
};

