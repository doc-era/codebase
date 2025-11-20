import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { CustomerDocument } from "./use-customer-documents.query";

type LinkDocumentData = {
  documentId: string;
};

interface UseLinkDocumentMutationProps {
  organizationId: string;
  customerId: string;
}

export const useLinkDocumentMutation = ({
  organizationId,
  customerId,
}: UseLinkDocumentMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<CustomerDocument, Error, LinkDocumentData>({
    mutationFn: async (data: LinkDocumentData) => {
      const response = await axios.post<CustomerDocument>(
        `/organizations/${organizationId}/customers/${customerId}/documents`,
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
      toast.success("Documento vinculado com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao vincular documento"
      );
    },
  });
};

