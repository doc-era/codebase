import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export type CustomerTaskStatus = "open" | "done" | "cancelled";
export type CustomerTaskRecurrence = "none" | "monthly" | "quarterly" | "yearly";

export type CustomerTask = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  recurrence: CustomerTaskRecurrence;
  status: CustomerTaskStatus;
  overdue: boolean;
  document: { id: string; name: string } | null;
  completedAt: string | null;
  completedBy: { type: "member" | "customer"; name: string } | null;
  createdAt: string;
  seriesId: string;
  nextTaskId: string | null;
};

export const buildCustomerTasksQueryKey = (organizationId: string, customerId: string) => [
  "customers",
  organizationId,
  customerId,
  "tasks",
];

export const useCustomerTasks = (organizationId: string, customerId: string, enabled: boolean = true) => {
  const axios = useAxios();

  return useQuery<CustomerTask[], Error>({
    queryKey: buildCustomerTasksQueryKey(organizationId, customerId),
    queryFn: async () => {
      const response = await axios.get<CustomerTask[]>(
        `/organizations/${organizationId}/customers/${customerId}/tasks`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!customerId,
  });
};
