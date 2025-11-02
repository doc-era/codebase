import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { UserCertificate, UploadCertificateData } from "@/types/certificate";
import { toast } from "sonner";
import { AxiosError } from "axios";

export const useUploadCertificateMutation = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UploadCertificateData) => {
      const response = await axios.post<UserCertificate>(
        "/users/me/certificates",
        data
      );
      return response.data;
    },
    onSuccess: (data) => {
      // Invalidate certificates query to refetch the list
      queryClient.invalidateQueries({ queryKey: ["certificates"] });

      toast.success("Certificado enviado com sucesso!", {
        description: `Certificado "${data.name}" foi adicionado.`,
      });
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const message =
        error.response?.data?.message ||
        "Erro ao enviar certificado. Verifique os dados e tente novamente.";

      toast.error("Erro ao enviar certificado", {
        description: message,
      });
    },
  });
};
