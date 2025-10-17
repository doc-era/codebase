import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { AxiosError } from "axios";
import { toast } from "sonner";

interface DeleteVersionParams {
  organizationId: string;
  documentId: string;
  versionId: string;
}

export const useDeleteVersionMutation = ({
  organizationId,
  documentId,
}: {
  organizationId: string;
  documentId: string;
}) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<
    void,
    AxiosError<{ message?: string }>,
    Pick<DeleteVersionParams, "versionId">
  >({
    mutationFn: async ({ versionId }) => {
      await axios.delete(
        `/organizations/${organizationId}/documents/${documentId}/versions/${versionId}`
      );
    },
    onSuccess: () => {
      toast.success("Versão excluída com sucesso!");
      // Invalidate versions query
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          organizationId,
          "documents",
          documentId,
          "versions",
        ],
      });
      // Invalidate tree query to update document info
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders", "tree"],
      });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Erro ao excluir versão.");
    },
  });
};
