import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useAxios } from "../useAxios";

type ShareOptions = { documentId: string; notify?: boolean };

const invalidateDocuments = (
  queryClient: ReturnType<typeof useQueryClient>,
  organizationId: string,
  customerId: string
) =>
  queryClient.invalidateQueries({
    queryKey: ["customers", organizationId, customerId, "documents"],
  });

const errorMessage = (error: unknown, fallback: string) =>
  (error as AxiosError<{ message?: string }>).response?.data?.message || fallback;

export const useShareCustomerDocument = (organizationId: string, customerId: string) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<unknown, Error, ShareOptions>({
    mutationFn: async ({ documentId, notify }) => {
      const response = await axios.put(
        `/organizations/${organizationId}/customers/${customerId}/documents/${documentId}/portal`,
        { notify: notify ?? false }
      );
      return response.data;
    },
    onSuccess: () => {
      invalidateDocuments(queryClient, organizationId, customerId);
      toast.success("Documento visível no portal");
    },
    onError: (error) => toast.error(errorMessage(error, "Erro ao compartilhar o documento")),
  });
};

export const useUnshareCustomerDocument = (organizationId: string, customerId: string) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<unknown, Error, string>({
    mutationFn: async (documentId) => {
      const response = await axios.delete(
        `/organizations/${organizationId}/customers/${customerId}/documents/${documentId}/portal`
      );
      return response.data;
    },
    onSuccess: () => {
      invalidateDocuments(queryClient, organizationId, customerId);
      toast.success("Documento removido do portal");
    },
    onError: (error) => toast.error(errorMessage(error, "Erro ao remover o documento do portal")),
  });
};

export const useUpdateSharedDocumentVersion = (organizationId: string, customerId: string) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<unknown, Error, string>({
    mutationFn: async (documentId) => {
      const response = await axios.post(
        `/organizations/${organizationId}/customers/${customerId}/documents/${documentId}/portal/update-version`
      );
      return response.data;
    },
    onSuccess: () => {
      invalidateDocuments(queryClient, organizationId, customerId);
      toast.success("Versão atualizada no portal");
    },
    onError: (error) => toast.error(errorMessage(error, "Erro ao atualizar a versão no portal")),
  });
};
