"use client";

import axios from "axios";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ClipboardCheck, FileText } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useRecurrenceCaption,
  useCompleteTask,
  useInvalidateTasks,
  usePortalTasks,
  type PortalTask,
} from "@/hooks/use-portal-tasks";
import { getErrorMessage } from "@/lib/api";
import { usePortalDueLabel, usePortalFirm, usePortalFormat } from "@/i18n/use-portal-format";
import { daysBetween } from "@/lib/dates";

function DueBadge({ task, today }: { task: PortalTask; today: string }) {
  const t = useTranslations();
  const dueLabel = usePortalDueLabel();
  if (task.overdue) {
    return (
      <span className="inline-flex rounded-de-sm bg-de-danger-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-de-danger">
        {t("portal.common.overdue")}
      </span>
    );
  }
  const days = daysBetween(today, task.dueDate);
  return (
    <span
      className={`inline-flex rounded-de-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
        days <= 3 ? "bg-de-warning-soft text-de-warning" : "bg-de-surface-sunken text-de-ink-muted"
      }`}
    >
      {dueLabel(days)}
    </span>
  );
}

function OpenCard({ task, today }: { task: PortalTask; today: string }) {
  const t = useTranslations();
  const { formatDay } = usePortalFormat();
  const [confirming, setConfirming] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasConfirming = useRef(false);
  const skipRestore = useRef(false);

  function focusHeading() {
    document.getElementById("em-aberto")?.focus();
  }

  // The trigger unmounts while confirming: keep focus inside the card.
  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
    else if (wasConfirming.current && !skipRestore.current) triggerRef.current?.focus();
    skipRestore.current = false;
    wasConfirming.current = confirming;
  }, [confirming]);
  const complete = useCompleteTask();
  const invalidate = useInvalidateTasks();
  const recurrenceCaption = useRecurrenceCaption();
  const caption = recurrenceCaption(task.recurrence);

  function confirm() {
    complete.mutate(task.id, {
      onSuccess: () => {
        // The card leaves "Em aberto": park focus on the section heading, not on its own trigger.
        skipRestore.current = true;
        focusHeading();
        setConfirming(false);
        toast.success(t("portal.tasks.completedToast"));
      },
      onError: (error) => {
        toast.error(getErrorMessage(error));
        if (axios.isAxiosError(error) && (error.response?.status === 409 || error.response?.status === 404)) {
          skipRestore.current = true;
          setConfirming(false);
          void invalidate().then(() => {
            if (triggerRef.current?.isConnected) triggerRef.current.focus();
            else focusHeading();
          });
        }
      },
    });
  }

  return (
    <article className="flex flex-col gap-3 rounded-de-lg border border-de-border bg-de-surface p-4 sm:p-5">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="m-0 min-w-0 font-de-display text-[15px] leading-[22px] font-semibold break-words">{task.title}</h3>
          <DueBadge task={task} today={today} />
        </div>
        <p className="m-0 text-[13px] text-de-ink-muted">
          {caption
            ? t("portal.tasks.deadlineRecurring", { date: formatDay(task.dueDate), recurrence: caption })
            : t("portal.tasks.deadline", { date: formatDay(task.dueDate) })}
        </p>
        {task.description && <p className="m-0 text-sm whitespace-pre-line text-de-ink">{task.description}</p>}
        {task.document && (
          <Link
            href={`/documentos/${task.document.id}`}
            className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-de-sm text-sm font-medium text-de-brand-ink hover:underline"
          >
            <FileText className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{task.document.name}</span>
          </Link>
        )}
      </div>
      {confirming ? (
        <div
          role="group"
          aria-label={t("portal.tasks.confirmLabel", { title: task.title })}
          className="flex flex-col gap-2 rounded-de-md bg-de-surface-sunken p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="m-0 text-sm text-de-ink">
            {task.recurrence !== "none"
              ? t("portal.tasks.confirmQuestionRecurring")
              : t("portal.tasks.confirmQuestion")}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={complete.isPending}>
              {t("portal.tasks.back")}
            </Button>
            <Button ref={confirmRef} size="sm" onClick={confirm} disabled={complete.isPending}>
              {t("portal.tasks.confirm")}
            </Button>
          </div>
        </div>
      ) : (
        <Button ref={triggerRef} className="w-full sm:w-auto sm:self-start" onClick={() => setConfirming(true)}>
          <CheckCircle2 />
          {t("portal.tasks.complete")}
        </Button>
      )}
    </article>
  );
}

export default function TasksPage() {
  const t = useTranslations();
  const { today: todayInZone, formatDay, formatInstantDay } = usePortalFormat();
  const firmArgs = usePortalFirm();
  const { data, isLoading, isError } = usePortalTasks();
  const today = todayInZone();
  const open = (data?.filter((task) => task.status === "open") ?? []).sort(
    (a, b) => Number(b.overdue) - Number(a.overdue) || a.dueDate.localeCompare(b.dueDate),
  );
  const done = data?.filter((task) => task.status === "done") ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold tracking-[-0.005em]">{t("portal.tasks.title")}</h1>
        <p className="m-0 text-sm text-de-ink-muted">{t("portal.tasks.subtitle", firmArgs)}</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-32 w-full rounded-de-lg" />
          <Skeleton className="h-32 w-full rounded-de-lg" />
        </div>
      ) : isError ? (
        <p className="m-0 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink">
          {t("portal.tasks.loadError")}
        </p>
      ) : data && data.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-12 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
            <ClipboardCheck className="size-5" />
          </span>
          <h2 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">{t("portal.tasks.emptyTitle")}</h2>
          <p className="m-0 max-w-[40ch] text-sm text-de-ink-muted">
            {t("portal.tasks.emptyBody", firmArgs)}
          </p>
        </div>
      ) : (
        <>
          <section aria-labelledby="em-aberto" className="flex flex-col gap-3">
            <h2 id="em-aberto" tabIndex={-1} className="m-0 outline-none font-de-display text-[15px] leading-[22px] font-semibold">
              {t("portal.tasks.openTitle")}
            </h2>
            {open.length === 0 ? (
              <p className="m-0 text-sm text-de-ink-muted">{t("portal.tasks.noOpen")}</p>
            ) : (
              open.map((task) => <OpenCard key={task.id} task={task} today={today} />)
            )}
          </section>
          {done.length > 0 && (
            <section aria-labelledby="concluidas" className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <h2 id="concluidas" className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
                  {t("portal.tasks.doneTitle")}
                </h2>
                <p className="m-0 text-xs text-de-ink-subtle">{t("portal.tasks.last90")}</p>
              </div>
              <ul className="m-0 flex list-none flex-col divide-y divide-de-border rounded-de-lg border border-de-border bg-de-surface p-0">
                {done.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 px-4 py-3">
                    <CheckCircle2 className="size-4 shrink-0 text-de-success" aria-hidden="true" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium">{task.title}</span>
                      <span className="text-xs text-de-ink-subtle">
                        {task.completedAt
                          ? t("portal.tasks.deadlineCompleted", {
                              date: formatDay(task.dueDate),
                              completed: formatInstantDay(task.completedAt),
                            })
                          : t("portal.tasks.deadline", { date: formatDay(task.dueDate) })}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
