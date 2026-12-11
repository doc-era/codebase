"use client";

import { useTranslations } from "next-intl";
import { formatApprovalDateTime } from "@/components/workflows/approvals/format-approval-date";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Meter, Panel, PanelHeader } from "@/components/de";
import { ApprovalWorkflow } from "@/types/approval-workflows";
import { ApprovalStatusBadge } from "@/components/workflows/approvals/ApprovalStatusBadge";
import { ApprovalStepsList } from "@/components/workflows/approvals/ApprovalStepsList";
import { dialogClass, dialogTitleClass } from "../ui";

interface VersionApprovalSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workflow: ApprovalWorkflow | undefined;
  versionNumber: number;
  orgId: string;
}

export function VersionApprovalSheet({ open, onOpenChange, workflow, versionNumber }: VersionApprovalSheetProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  if (!workflow) return null;

  const totalSteps = workflow.steps.length;
  const completedSteps = workflow.steps.filter(
    (s) => s.status === "approved" || s.status === "rejected" || s.status === "skipped"
  ).length;
  const progress = (completedSteps / totalSteps) * 100;
  const startedAt = formatApprovalDateTime(workflow.createdAt, dateLocale);
  const completedAt = workflow.completedAt ? formatApprovalDateTime(workflow.completedAt, dateLocale) : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className={`${dialogClass} w-full gap-0 overflow-y-auto bg-de-canvas p-0 sm:max-w-xl`}>
        <SheetHeader className="gap-1 border-b border-de-border bg-de-surface px-6 py-5 pr-12">
          <div className="flex flex-wrap items-center gap-3">
            <SheetTitle className={`${dialogTitleClass} text-lg leading-[26px]`}>
              {t("workflows.approvals.sheet.title", { version: versionNumber })}
            </SheetTitle>
            <ApprovalStatusBadge status={workflow.status} size="sm" />
          </div>
          <SheetDescription className="text-[13px] text-de-ink-muted">
            {t("workflows.approvals.sheet.description")}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 p-6">
          <Panel>
            <PanelHeader size="sm" title={t("workflows.approvals.sheet.infoTitle")} />
            <dl className="m-0 grid grid-cols-[140px_1fr] gap-x-3 gap-y-2.5 px-5 py-4 text-[13px] leading-[18px]">
              <dt className="text-de-ink-muted">{t("workflows.approvals.sheet.policy")}</dt>
              <dd className="m-0 min-w-0 font-medium break-words">{workflow.policy.name}</dd>
              {workflow.version && (
                <>
                  <dt className="text-de-ink-muted">{t("workflows.approvals.sheet.version")}</dt>
                  <dd className="m-0 min-w-0">
                    <span className="font-de-mono text-xs font-semibold">{t("workflows.approvals.sheet.versionShort", { version: workflow.version.versionNumber })}</span>
                    <span className="text-de-ink-muted">
                      {" · "}
                      {t("workflows.approvals.sheet.uploadedBy", { name: workflow.version.uploadedBy.name })}
                    </span>
                  </dd>
                </>
              )}
              <dt className="text-de-ink-muted">{t("workflows.approvals.sheet.initiatedBy")}</dt>
              <dd className="m-0 min-w-0 break-words">{workflow.initiatedBy.name}</dd>
              <dt className="text-de-ink-muted">{t("workflows.approvals.sheet.startedAt")}</dt>
              <dd className="m-0 tabular-nums">
                {startedAt}
              </dd>
              {workflow.completedAt && (
                <>
                  <dt className="text-de-ink-muted">{t("workflows.approvals.sheet.completedAt")}</dt>
                  <dd className="m-0 tabular-nums">
                    {completedAt}
                  </dd>
                </>
              )}
            </dl>
          </Panel>

          <Panel>
            <PanelHeader size="sm" title={t("workflows.approvals.sheet.progressTitle")} />
            <div className="flex flex-col gap-2 px-5 py-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-de-ink-muted">{t("workflows.approvals.sheet.stepsDone")}</span>
                <span className="font-de-mono text-xs font-medium tabular-nums">
                  {t("workflows.approvals.sheet.stepsDoneCount", { completed: completedSteps, total: totalSteps })}
                </span>
              </div>
              <Meter value={progress} label={t("workflows.approvals.sheet.stepsDoneLabel", { completed: completedSteps, total: totalSteps })} />
              <p className="m-0 text-xs text-de-ink-subtle">{t("workflows.approvals.sheet.percentDone", { percent: Math.round(progress) })}</p>
            </div>
          </Panel>

          {/* The steps list draws its own cards. */}
          <section className="flex flex-col gap-3">
            <h3 className="m-0 font-de-display text-base leading-6 font-semibold">{t("workflows.approvals.sheet.stepsTitle")}</h3>
            <ApprovalStepsList steps={workflow.steps} currentStepOrder={workflow.currentStepOrder} />
          </section>
        </div>
      </SheetContent>
    </Sheet>
  );
}
