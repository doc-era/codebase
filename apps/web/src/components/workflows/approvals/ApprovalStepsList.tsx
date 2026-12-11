import {
  ApprovalWorkflowStep,
  ApprovalAction,
} from "@/types/approval-workflows";
import { ApprovalStatusBadge } from "./ApprovalStatusBadge";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { User, MessageSquare, Clock, CheckCircle, XCircle } from "lucide-react";
import { Badge } from "@/components/de";
import { cn } from "@/lib/utils";

interface ApprovalStepsListProps {
  steps: ApprovalWorkflowStep[];
  currentStepOrder: number;
}

function ActionItem({ action }: { action: ApprovalAction }) {
  const dateLocale = useDateFnsLocale();
  const isApproved = action.action === "approved";
  const Icon = isApproved ? CheckCircle : XCircle;
  const actionAt = format(new Date(action.actionAt), "Pp", { locale: dateLocale });

  return (
    <div className="flex items-start gap-3 rounded-de-md bg-de-surface-sunken p-3">
      <Icon
        className={cn("mt-0.5 size-4 shrink-0", isApproved ? "text-de-success" : "text-de-danger")}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <User className="size-3.5 text-de-ink-muted" aria-hidden="true" />
            <span className="text-[13px] font-medium">{action.approver.name}</span>
          </div>
          <span className="font-de-mono text-xs text-de-ink-subtle tabular-nums">
            {actionAt}
          </span>
        </div>
        {action.comment && (
          <div className="flex items-start gap-1.5 text-[13px] leading-[18px] text-de-ink-muted">
            <MessageSquare className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <p className="m-0 break-words">{action.comment}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function StepItem({
  step,
  isCurrent,
}: {
  step: ApprovalWorkflowStep;
  isCurrent: boolean;
}) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-de-md border bg-de-surface p-4",
        isCurrent ? "border-de-brand shadow-de-sm" : "border-de-border"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h4 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold break-words">
            <span className="text-de-ink-muted">{t("workflows.approvals.steps.stepTitle", { order: step.stepOrder })}</span> {step.stepName}
          </h4>
          {(step.isRequired || isCurrent) && (
            <div className="flex flex-wrap items-center gap-2">
              {step.isRequired && <Badge dot={false}>{t("workflows.approvals.steps.required")}</Badge>}
              {isCurrent && (
                <Badge tone="info" dot={false}>
                  {t("workflows.approvals.steps.current")}
                </Badge>
              )}
            </div>
          )}
        </div>
        <ApprovalStatusBadge status={step.status} size="sm" />
      </div>

      {step.dueAt && step.status === "pending" && (
        <div className="flex items-center gap-1.5 text-[13px] text-de-ink-muted">
          <Clock className="size-3.5" aria-hidden="true" />
          <span>
            {t("workflows.approvals.steps.due", {
              date: format(new Date(step.dueAt), "Pp", {
                locale: dateLocale,
              }),
            })}
          </span>
        </div>
      )}

      {step.actions.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-de-border pt-3">
          <p className="m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">{t("workflows.approvals.steps.actions")}</p>
          {step.actions.map((action) => (
            <ActionItem key={action.id} action={action} />
          ))}
        </div>
      )}
    </li>
  );
}

export function ApprovalStepsList({
  steps,
  currentStepOrder,
}: ApprovalStepsListProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0 font-de-sans text-sm text-de-ink">
      {steps.map((step) => (
        <StepItem
          key={step.id}
          step={step}
          isCurrent={step.stepOrder === currentStepOrder}
        />
      ))}
    </ul>
  );
}
