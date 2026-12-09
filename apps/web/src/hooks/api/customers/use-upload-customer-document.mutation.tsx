import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

export type UploadCustomerDocumentData = {
  name: string;
  description?: string;
  storageFileId: string;
  customerServiceFlowId?: string;
  folderId?: string;
};

export type UploadCustomerDocumentResult = {
  id: string;
  versionId: string;
  folderId: string;
};

interface UseUploadCustomerDocumentMutationProps {
  organizationId: string;
  customerId: string;
  /** Skip the success toast when the caller follows up with another action. */
  silent?: boolean;
}

export const NEEDS_FOLDER_MESSAGE = "Selecione uma pasta";

export const useUploadCustomerDocumentMutation = ({
  organizationId,
  customerId,
  silent = false,
}: UseUploadCustomerDocumentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<UploadCustomerDocumentResult, AxiosError<{ message?: string }>, UploadCustomerDocumentData>({
    mutationFn: async (data) => {
      const response = await axios.post<UploadCustomerDocumentResult>(
        `/organizations/${organizationId}/customers/${customerId}/documents/upload`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId, customerId, "documents"],
      });
      queryClient.invalidateQueries({
        queryKey: ["customers", organizationId, customerId],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", organizationId, "folders"],
      });
      if (!silent) toast.success("Documento enviado com sucesso");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Erro ao enviar documento");
    },
  });
};

export const isNeedsFolderError = (error: unknown) => {
  const e = error as AxiosError<{ message?: string | string[] }>;
  const message = e?.response?.data?.message;
  return (
    e?.response?.status === 400 &&
    (Array.isArray(message) ? message.includes(NEEDS_FOLDER_MESSAGE) : message === NEEDS_FOLDER_MESSAGE)
  );
};
