import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";

interface EmptyTrashMutationProps {
  organizationId: string;
}

export const useEmptyTrashMutation = ({
  organizationId,
}: EmptyTrashMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await axios.delete(`/organizations/${organizationId}/trash`);
    },
    onSuccess: () => {
      // Invalidate trash list
      queryClient.invalidateQueries({
        queryKey: ["trash", organizationId],
      });

      toast.success("Lixeira esvaziada com sucesso");
    },
    onError: () => {
      toast.error("Erro ao esvaziar lixeira. Tente novamente.");
    },
  });
};
