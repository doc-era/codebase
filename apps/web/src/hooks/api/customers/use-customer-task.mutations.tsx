import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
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
  const { axios, base, refresh } = useTasksBase(organizationId, customerId);
  return useMutation<CustomerTask, Error, CreateCustomerTaskInput>({
    mutationFn: async (input) => (await axios.post<CustomerTask>(base, input)).data,
    onSuccess: () => {
      refresh();
      toast.success("Tarefa enviada ao cliente");
    },
    onError: (error) => toast.error(errorMessage(error, "Erro ao criar a tarefa")),
  });
};

export const useUpdateCustomerTask = (organizationId: string, customerId: string) => {
  const { axios, base, refresh } = useTasksBase(organizationId, customerId);
  return useMutation<CustomerTask, Error, { taskId: string; input: UpdateCustomerTaskInput }>({
    mutationFn: async ({ taskId, input }) => (await axios.patch<CustomerTask>(`${base}/${taskId}`, input)).data,
    onSuccess: () => {
      refresh();
      toast.success("Tarefa atualizada");
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, "Erro ao atualizar a tarefa"));
    },
  });
};

export const useCompleteCustomerTask = (organizationId: string, customerId: string) => {
  const { axios, base, refresh } = useTasksBase(organizationId, customerId);
  return useMutation<unknown, Error, string>({
    mutationFn: async (taskId) => (await axios.post(`${base}/${taskId}/complete`)).data,
    onSuccess: () => {
      refresh();
      toast.success("Tarefa concluída");
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, "Erro ao concluir a tarefa"));
    },
  });
};

export const useCancelCustomerTask = (organizationId: string, customerId: string) => {
  const { axios, base, refresh } = useTasksBase(organizationId, customerId);
  return useMutation<unknown, Error, string>({
    mutationFn: async (taskId) => (await axios.post(`${base}/${taskId}/cancel`)).data,
    onSuccess: () => {
      refresh();
      toast.success("Tarefa cancelada");
    },
    onError: (error) => {
      refresh();
      toast.error(errorMessage(error, "Erro ao cancelar a tarefa"));
    },
  });
};
