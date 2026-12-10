import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useAxios } from "../useAxios";
import {
  buildCustomerDocumentRequestsQueryKey,
  type CustomerDocumentRequest,
} from "./use-customer-document-requests.query";

export type CreateDocumentRequestInput = {
  title?: string;
  description?: string;
  dueDate?: string;
  targetFolderId?: string;
  customerServiceFlowStepId?: string;
  serviceFlowStepDocumentId?: string;
};

const errorMessage = (error: unknown, fallback: string) =>
  (error as AxiosError<{ message?: string }>).response?.data?.message || fallback;

function useRequestsBase(organizationId: string, customerId: string) {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const base = `/organizations/${organizationId}/customers/${customerId}/document-requests`;
  const refresh = () => {
    queryClient.invalidateQueries({
      queryKey: buildCustomerDocumentRequestsQueryKey(organizationId, customerId),
    });
    // Accepting links the files to the client
    queryClient.invalidateQueries({ queryKey: ["customers", organizationId, customerId, "documents"] });
    // A request tied to a service step changes what the timeline shows
    queryClient.invalidateQueries({ queryKey: ["customer-service-flow"] });
  };
  return { axios, base, refresh };
}

export const useCreateDocumentRequest = (organizationId: string, customerId: string) => {
  const { axios, base, refresh } = useRequestsBase(organizationId, customerId);
  return useMutation<CustomerDocumentRequest, Error, CreateDocumentRequestInput>({
    mutationFn: async (input) => (await axios.post<CustomerDocumentRequest>(base, input)).data,
    onSuccess: () => {
      refresh();
      toast.success("Solicitação enviada ao cliente");
    },
    onError: (error) => toast.error(errorMessage(error, "Erro ao solicitar o documento")),
  });
};

export const useCancelDocumentRequest = (organizationId: string, customerId: string) => {
  const { axios, base, refresh } = useRequestsBase(organizationId, customerId);
  return useMutation<unknown, Error, string>({
    mutationFn: async (requestId) => (await axios.post(`${base}/${requestId}/cancel`)).data,
    onSuccess: () => {
      refresh();
      toast.success("Solicitação cancelada");
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, "Erro ao cancelar a solicitação"));
    },
  });
};

export const useAcceptDocumentRequest = (organizationId: string, customerId: string) => {
  const { axios, base, refresh } = useRequestsBase(organizationId, customerId);
  return useMutation<unknown, Error, string>({
    mutationFn: async (requestId) => (await axios.post(`${base}/${requestId}/accept`)).data,
    onSuccess: () => {
      refresh();
      toast.success("Documento aceito");
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, "Erro ao aceitar o documento"));
    },
  });
};

export const useRejectDocumentRequest = (organizationId: string, customerId: string) => {
  const { axios, base, refresh } = useRequestsBase(organizationId, customerId);
  return useMutation<unknown, Error, { requestId: string; reason: string }>({
    mutationFn: async ({ requestId, reason }) =>
      (await axios.post(`${base}/${requestId}/reject`, { reason })).data,
    onSuccess: () => {
      refresh();
      toast.success("Documento recusado; o cliente poderá enviar de novo");
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, "Erro ao recusar o documento"));
    },
  });
};
