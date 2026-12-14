import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useAxios } from "../useAxios";
import {
  buildCustomerTasksQueryKey,
  type CustomerTask,
  type CustomerTaskRecurrence,
} from "./use-customer-tasks.query";

export type CreateCustomerTaskInput = {
  title: string;
  description?: string;
  dueDate: string;
  recurrence?: CustomerTaskRecurrence;
  documentId?: string;
};

export type UpdateCustomerTaskInput = {
  title?: string;
  description?: string;
  dueDate?: string;
  recurrence?: CustomerTaskRecurrence;
  /** null removes the document. */
  documentId?: string | null;
};

const errorMessage = (error: unknown, fallback: string) =>
  (error as AxiosError<{ message?: string }>).response?.data?.message || fallback;

function useTasksBase(organizationId: string, customerId: string) {
  const queryClient = useQueryClient();
  const axios = useAxios();
  const base = `/organizations/${organizationId}/customers/${customerId}/tasks`;
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: buildCustomerTasksQueryKey(organizationId, customerId) });
    // Attaching a document shares it with the client
    queryClient.invalidateQueries({ queryKey: ["customers", organizationId, customerId, "documents"] });
  };
  return { axios, base, refresh };
}

export const useCreateCustomerTask = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const { axios, base, refresh } = useTasksBase(organizationId, customerId);
  return useMutation<CustomerTask, Error, CreateCustomerTaskInput>({
    mutationFn: async (input) => (await axios.post<CustomerTask>(base, input)).data,
    onSuccess: () => {
      refresh();
      toast.success(t("customers.tasks.toast.created"));
    },
    onError: (error) => toast.error(errorMessage(error, t("customers.tasks.toast.createError"))),
  });
};

export const useUpdateCustomerTask = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const { axios, base, refresh } = useTasksBase(organizationId, customerId);
  return useMutation<CustomerTask, Error, { taskId: string; input: UpdateCustomerTaskInput }>({
    mutationFn: async ({ taskId, input }) => (await axios.patch<CustomerTask>(`${base}/${taskId}`, input)).data,
    onSuccess: () => {
      refresh();
      toast.success(t("customers.tasks.toast.updated"));
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, t("customers.tasks.toast.updateError")));
    },
  });
};

export const useCompleteCustomerTask = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const { axios, base, refresh } = useTasksBase(organizationId, customerId);
  return useMutation<unknown, Error, string>({
    mutationFn: async (taskId) => (await axios.post(`${base}/${taskId}/complete`)).data,
    onSuccess: () => {
      refresh();
      toast.success(t("customers.tasks.toast.completed"));
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, t("customers.tasks.toast.completeError")));
    },
  });
};

export const useCancelCustomerTask = (organizationId: string, customerId: string) => {
  const t = useTranslations();
  const { axios, base, refresh } = useTasksBase(organizationId, customerId);
  return useMutation<unknown, Error, string>({
    mutationFn: async (taskId) => (await axios.post(`${base}/${taskId}/cancel`)).data,
    onSuccess: () => {
      refresh();
      toast.success(t("customers.tasks.toast.cancelled"));
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, t("customers.tasks.toast.cancelError")));
    },
  });
};
