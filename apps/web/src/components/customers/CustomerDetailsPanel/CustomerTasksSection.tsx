"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { CheckSquare, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Badge, Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine, buttonClass } from "@/components/de";
import type { BadgeTone } from "@/components/de";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useCustomerPortalAccess } from "@/hooks/api/customers/use-customer-portal-access.query";
import {
  useCustomerTasks,
  type CustomerTask,
  type CustomerTaskRecurrence,
  type CustomerTaskStatus,
} from "@/hooks/api/customers/use-customer-tasks.query";
import {
  useCancelCustomerTask,
  useCompleteCustomerTask,
} from "@/hooks/api/customers/use-customer-task.mutations";
import { buildDocumentUrl } from "@/utils/buildDocumentUrl";
import { CustomerTaskDialog } from "../CustomerTaskDialog";
import { dialogClass, dialogTitleClass, tdClass, thClass } from "../ui";
import { portalGateReasonKey } from "./portal-gate";
import { BaseSectionProps } from "./types";

const STATUS: Record<CustomerTaskStatus, { label: MessageKey; tone: BadgeTone }> = {
  open: { label: "customers.tasks.status.open", tone: "warning" },
  done: { label: "customers.tasks.status.done", tone: "success" },
  cancelled: { label: "customers.tasks.status.cancelled", tone: "neutral" },
};

const RECURRENCE_CAPTION: Record<Exclude<CustomerTaskRecurrence, "none">, MessageKey> = {
  monthly: "customers.tasks.recurrence.monthly",
  quarterly: "customers.tasks.recurrence.quarterly",
  yearly: "customers.tasks.recurrence.yearly",
};

const formatDueDate = (dueDate: string, locale: DateFnsLocale) => format(new Date(`${dueDate}T12:00:00`), "P", { locale });

// The API already returns "<cliente> (portal)" for customer completions.
const completedByLabel = (task: CustomerTask) => task.completedBy?.name ?? null;

interface CustomerTasksSectionProps extends BaseSectionProps {
  orgId: string;
}

/** Tasks the firm gives the client through the portal. */
export function CustomerTasksSection({ customer, orgId }: CustomerTasksSectionProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const { hasPermission } = useOrganization();
  const canShare = hasPermission("customers.portal_share");
  const [dialog, setDialog] = useState<{ task: CustomerTask | null } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "complete" | "cancel"; task: CustomerTask } | null>(null);

  const { data: portalAccess, isError: accessFailed } = useCustomerPortalAccess(orgId, customer.id, canShare);
  const { data: tasks, isLoading, isError, refetch, isRefetching } = useCustomerTasks(orgId, customer.id, canShare);
  const completeMutation = useCompleteCustomerTask(orgId, customer.id);
  const cancelMutation = useCancelCustomerTask(orgId, customer.id);

  if (!canShare) return null;

  const hasAccess = portalAccess?.status === "active";
  const accessReasonKey = portalGateReasonKey(portalAccess, accessFailed);
  const accessReason = accessReasonKey ? t(accessReasonKey) : null;
  const busy = completeMutation.isPending || cancelMutation.isPending;
  const repeats = !!confirm && confirm.task.recurrence !== "none";

  return (
    <>
      <Panel aria-label={t("customers.tasks.title")}>
        <PanelHeader
          title={t("customers.tasks.title")}
          actions={
            <Button
              size="sm"
              onClick={() => setDialog({ task: null })}
              disabled={!hasAccess}
              aria-describedby={accessReason ? "customer-tasks-access-reason" : undefined}
            >
              {t("customers.tasks.new")}
            </Button>
          }
        />
        {accessReason && (
          <p id="customer-tasks-access-reason" className="m-0 border-b border-de-border px-4 py-2.5 text-xs text-de-ink-muted">
            {accessReason}
          </p>
        )}
        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <SkeletonLine className="h-10 w-full" />
            <SkeletonLine className="h-10 w-full" />
          </div>
        ) : isError ? (
          <PanelError
            title={t("customers.tasks.loadError")}
            onRetry={refetch}
            retrying={isRefetching}
            className="py-6"
          />
        ) : !tasks || tasks.length === 0 ? (
          <PanelEmpty icon={<CheckSquare strokeWidth={1.75} />} title={t("customers.tasks.emptyTitle")}>
            {t("customers.tasks.emptyHint")}
          </PanelEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>{t("customers.tasks.columns.task")}</th>
                  <th className={thClass}>{t("customers.tasks.columns.due")}</th>
                  <th className={thClass}>{t("customers.tasks.columns.status")}</th>
                  <th className={thClass}>{t("customers.tasks.columns.document")}</th>
                  <th className={thClass}>
                    <span className="sr-only">{t("customers.tasks.columns.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  const status = STATUS[task.status];
                  const completedBy = completedByLabel(task);
                  return (
                    <tr key={task.id} className="align-top hover:bg-de-surface-hover">
                      <td className={`${tdClass} h-auto py-2.5`}>
                        <div className="font-medium">{task.title}</div>
                        {task.recurrence !== "none" && (
                          <div className="text-xs text-de-ink-muted">{t(RECURRENCE_CAPTION[task.recurrence])}</div>
                        )}
                      </td>
                      <td className={`${tdClass} h-auto py-2.5 whitespace-nowrap text-de-ink-muted`}>
                        <div className="flex items-center gap-2">
                          {formatDueDate(task.dueDate, dateLocale)}
                          {task.status === "open" && task.overdue && <Badge tone="danger">{t("customers.tasks.overdue")}</Badge>}
                        </div>
                      </td>
                      <td className={`${tdClass} h-auto py-2.5`}>
                        <Badge tone={status.tone}>{t(status.label)}</Badge>
                        {task.status === "done" && completedBy && (
                          <div className="mt-1 text-xs text-de-ink-muted">{t("customers.tasks.completedBy", { name: completedBy })}</div>
                        )}
                      </td>
                      <td className={`${tdClass} h-auto py-2.5`}>
                        {task.document ? (
                          <a
                            href={buildDocumentUrl(orgId, task.document.id)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-de-brand-ink hover:underline"
                          >
                            {task.document.name}
                            <ExternalLink className="size-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-de-ink-muted">—</span>
                        )}
                      </td>
                      <td className={`${tdClass} h-auto py-2.5 text-right whitespace-nowrap`}>
                        {task.status === "open" && (
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={t("customers.tasks.editAria", { title: task.title })}
                              disabled={busy}
                              onClick={() => setDialog({ task })}
                            >
                              {t("customers.tasks.edit")}
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              aria-label={t("customers.tasks.completeAria", { title: task.title })}
                              disabled={busy}
                              onClick={() => setConfirm({ kind: "complete", task })}
                            >
                              {t("customers.tasks.complete")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={t("customers.tasks.cancelAria", { title: task.title })}
                              disabled={busy}
                              onClick={() => setConfirm({ kind: "cancel", task })}
                            >
                              {t("customers.tasks.cancel")}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <CustomerTaskDialog
        open={!!dialog}
        onOpenChange={(open) => !open && setDialog(null)}
        organizationId={orgId}
        customerId={customer.id}
        task={dialog?.task}
      />

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent className={dialogClass}>
          <AlertDialogHeader>
            <AlertDialogTitle className={dialogTitleClass}>
              {confirm?.kind === "complete" ? t("customers.tasks.confirm.completeTitle") : t("customers.tasks.confirm.cancelTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "complete"
                ? repeats
                  ? confirm.task.nextTaskId
                    ? t("customers.tasks.confirm.nextCreated")
                    : t("customers.tasks.confirm.nextAuto")
                  : t("customers.tasks.confirm.completeSimple")
                : repeats
                  ? t("customers.tasks.confirm.cancelRepeats")
                  : t("customers.tasks.confirm.cancelSimple")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("customers.tasks.confirm.back")}</AlertDialogCancel>
            <AlertDialogAction
              className={buttonClass({ variant: "primary" })}
              onClick={() => {
                if (!confirm) return;
                if (confirm.kind === "complete") completeMutation.mutate(confirm.task.id);
                else cancelMutation.mutate(confirm.task.id);
              }}
            >
              {confirm?.kind === "complete" ? t("customers.tasks.confirm.completeAction") : t("customers.tasks.confirm.cancelAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
