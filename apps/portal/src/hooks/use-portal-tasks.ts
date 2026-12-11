import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { MessageKey } from "@doc-era/i18n";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { usePortalMe } from "@/hooks/use-portal-me";
import { daysBetween, todayIn } from "@/lib/dates";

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
  const { data: me } = usePortalMe();
  const timeZone = me?.timezone;
  return useQuery({
    queryKey: TASKS_KEY,
    queryFn: fetchTasks,
    select: (items) => {
      const today = todayIn(timeZone);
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

export const RECURRENCE_CAPTION: Record<PortalTaskRecurrence, MessageKey | null> = {
  none: null,
  monthly: "portal.tasks.recurrence.monthly",
  quarterly: "portal.tasks.recurrence.quarterly",
  yearly: "portal.tasks.recurrence.yearly",
};

/** The recurrence caption (e.g. every month), or null for a one-off task. */
export function useRecurrenceCaption() {
  const t = useTranslations();
  return useCallback(
    (recurrence: PortalTaskRecurrence) => {
      const key = RECURRENCE_CAPTION[recurrence];
      return key ? t(key) : null;
    },
    [t],
  );
}
