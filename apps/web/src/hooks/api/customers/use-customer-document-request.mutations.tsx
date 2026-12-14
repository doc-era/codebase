import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();
  const { axios, base, refresh } = useRequestsBase(organizationId, customerId);
  return useMutation<CustomerDocumentRequest, Error, CreateDocumentRequestInput>({
    mutationFn: async (input) => (await axios.post<CustomerDocumentRequest>(base, input)).data,
    onSuccess: () => {
      refresh();
      toast.success(t("customers.requests.toast.created"));
    },
    onError: (error) => toast.error(errorMessage(error, t("customers.requests.toast.createError"))),
  });
};

export const useCancelDocumentRequest = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const { axios, base, refresh } = useRequestsBase(organizationId, customerId);
  return useMutation<unknown, Error, string>({
    mutationFn: async (requestId) => (await axios.post(`${base}/${requestId}/cancel`)).data,
    onSuccess: () => {
      refresh();
      toast.success(t("customers.requests.toast.cancelled"));
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, t("customers.requests.toast.cancelError")));
    },
  });
};

export const useAcceptDocumentRequest = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const { axios, base, refresh } = useRequestsBase(organizationId, customerId);
  return useMutation<unknown, Error, string>({
    mutationFn: async (requestId) => (await axios.post(`${base}/${requestId}/accept`)).data,
    onSuccess: () => {
      refresh();
      toast.success(t("customers.requests.toast.accepted"));
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, t("customers.requests.toast.acceptError")));
    },
  });
};

export const useRejectDocumentRequest = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const { axios, base, refresh } = useRequestsBase(organizationId, customerId);
  return useMutation<unknown, Error, { requestId: string; reason: string }>({
    mutationFn: async ({ requestId, reason }) =>
      (await axios.post(`${base}/${requestId}/reject`, { reason })).data,
    onSuccess: () => {
      refresh();
      toast.success(t("customers.requests.toast.rejected"));
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, t("customers.requests.toast.rejectError")));
    },
  });
};
