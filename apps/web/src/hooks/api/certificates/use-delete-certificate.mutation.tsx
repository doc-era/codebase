import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

export const useDeleteCertificateMutation = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (certificateId: string) => {
      await axios.delete(`/users/me/certificates/${certificateId}`);
    },
    onSuccess: () => {
      // Invalidate certificates query to refetch the list
      queryClient.invalidateQueries({ queryKey: ["certificates"] });

      toast.success("Certificado deletado com sucesso!");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const message =
        error.response?.data?.message ||
        "Erro ao deletar certificado. Tente novamente.";

      toast.error("Erro ao deletar certificado", {
        description: message,
      });
    },
  });
};
