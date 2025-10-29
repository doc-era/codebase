import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAxios } from "../../useAxios";
import { AxiosError } from "axios";

interface UseDeleteDocumentTypeMutationProps {
  organizationId: string;
}

export const useDeleteDocumentTypeMutation = ({
  organizationId,
}: UseDeleteDocumentTypeMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (id: string) => {
      await axios.delete(
        `/organizations/${organizationId}/document-types/${id}`
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "document-types"],
      });
      toast.success("Tipo de documento excluído com sucesso");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      toast.error(
        error.response?.data?.message || "Erro ao excluir tipo de documento"
      );
    },
  });
};
