import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";

interface PermanentDeleteData {
  itemId: string;
  itemType: "document" | "folder" | "version";
}

interface PermanentDeleteMutationProps {
  organizationId: string;
}

export const usePermanentDeleteMutation = ({
  organizationId,
}: PermanentDeleteMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: PermanentDeleteData) => {
      await axios.delete(
        `/organizations/${organizationId}/trash/${data.itemType}/${data.itemId}`
      );
    },
    onSuccess: () => {
      // Invalidate trash list
      queryClient.invalidateQueries({
        queryKey: ["trash", organizationId],
      });

      toast.success("Item excluído permanentemente");
    },
    onError: () => {
      toast.error("Erro ao excluir item permanentemente. Tente novamente.");
    },
  });
};
