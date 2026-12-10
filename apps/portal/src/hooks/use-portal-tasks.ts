import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { daysBetween, todayInSaoPaulo } from "@/lib/dates";

export type PortalTaskRecurrence = "none" | "monthly" | "quarterly" | "yearly";

export type PortalTask = {
  id: string;
  title: string;
  description: string | null;
  /** `YYYY-MM-DD` */
  dueDate: string;
  recurrence: PortalTaskRecurrence;
  status: "open" | "done";
  overdue: boolean;
  document: { id: string; name: string } | null;
  completedAt: string | null;
};

export const TASKS_KEY = ["portal", "tasks"] as const;

async function fetchTasks() {
  return (await api.get<{ items: PortalTask[] }>("/tasks")).data.items;
}

export function usePortalTasks() {
  return useQuery({ queryKey: TASKS_KEY, queryFn: fetchTasks });
}

/** Open tasks that are overdue or due within 3 days, for the nav badge; shares the tasks query. */
export function useUrgentTaskCount() {
  return useQuery({
    queryKey: TASKS_KEY,
    queryFn: fetchTasks,
    select: (items) => {
      const today = todayInSaoPaulo();
      return items.filter((t) => t.status === "open" && (t.overdue || daysBetween(today, t.dueDate) <= 3)).length;
    },
  });
}

export function useInvalidateTasks() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: TASKS_KEY });
}

export function useCompleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string) => (await api.post<{ status: "done" }>(`/tasks/${taskId}/complete`)).data,
    // Success creates the next occurrence of a repeating task, so refetch the list.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}

export const RECURRENCE_CAPTION: Record<PortalTaskRecurrence, string | null> = {
  none: null,
  monthly: "Repete todo mês",
  quarterly: "Repete todo trimestre",
  yearly: "Repete todo ano",
};
