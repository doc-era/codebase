import { useTranslations } from "next-intl";
import { Button, Meter } from "@/components/de";
import {
  ApprovalWorkflow,
  ApprovalWorkflowStatus,
  ApprovalWorkflowStepStatus,
} from "@/types/approval-workflows";
import { ApprovalStatusBadge } from "./ApprovalStatusBadge";
import { formatApprovalDateTime } from "./format-approval-date";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { CheckCircle2, XCircle } from "lucide-react";
import { useCancelWorkflowMutation } from "@/hooks/api/workflows/approvals/use-cancel-workflow.mutation";
import { useState } from "react";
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
import { ApproveRejectDialog } from "./ApproveRejectDialog";

interface ApprovalWorkflowCardProps {
  workflow: ApprovalWorkflow;
  orgId: string;
  showCancelButton?: boolean;
  showApprovalActions?: boolean;
}

export function ApprovalWorkflowCard({
  workflow,
  orgId,
  showCancelButton = false,
  showApprovalActions = false,
}: ApprovalWorkflowCardProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [approvalAction, setApprovalAction] = useState<{
    action: "approve" | "reject";
    stepId: string;
  } | null>(null);
  const cancelMutation = useCancelWorkflowMutation();

  const createdAt = formatApprovalDateTime(workflow.createdAt, dateLocale);
  const totalSteps = workflow.steps.length;
  const completedSteps = workflow.steps.filter(
    (s) =>
      s.status === ApprovalWorkflowStepStatus.APPROVED ||
      s.status === ApprovalWorkflowStepStatus.REJECTED ||
      s.status === ApprovalWorkflowStepStatus.SKIPPED
  ).length;
  const progress = (completedSteps / totalSteps) * 100;

  // Get current pending step that user can approve
  const currentPendingStep = workflow.steps.find(
    (s) => s.status === ApprovalWorkflowStepStatus.PENDING
  );

  const handleCancel = () => {
    cancelMutation.mutate({
      orgId,
      workflowId: workflow.id,
    });
    setShowCancelDialog(false);
  };

  const open =
    workflow.status === ApprovalWorkflowStatus.PENDING || workflow.status === ApprovalWorkflowStatus.IN_PROGRESS;

  // Shown in the document's narrow side column, so everything stacks or wraps
  return (
    <>
      <div className="flex min-w-0 flex-col gap-3 rounded-de-md border border-de-border bg-de-surface p-3 font-de-sans text-de-ink">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h4 className="m-0 min-w-0 text-sm leading-5 font-semibold break-words">{workflow.policy.name}</h4>
          <ApprovalStatusBadge status={workflow.status} size="sm" />
        </div>

        <p className="m-0 text-xs leading-4 text-de-ink-muted">
          {workflow.version && `${t("workflows.approvals.card.version", { version: workflow.version.versionNumber })} · `}
          {createdAt}
          <br />
          {t("workflows.approvals.card.initiatedBy", { name: workflow.initiatedBy.name })}
        </p>

        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap justify-between gap-x-2 text-xs">
            <span className="text-de-ink-muted">{t("workflows.approvals.card.progress")}</span>
            <span className="font-medium">
              {t("workflows.approvals.card.stepsProgress", { completed: completedSteps, total: totalSteps })}
            </span>
          </div>
          <Meter value={progress} label={t("workflows.approvals.card.progressLabel")} />
        </div>

        <ol className="m-0 list-none p-0">
          {workflow.steps.map((step) => (
            <li
              key={step.id}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-de-border py-2 last:pb-0"
            >
              <span className="min-w-0 text-[13px] break-words">
                {step.stepOrder}. {step.stepName}
              </span>
              <ApprovalStatusBadge status={step.status} size="sm" />
            </li>
          ))}
        </ol>

        {showApprovalActions && currentPendingStep && open && (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              className="flex-1"
              onClick={() => setApprovalAction({ action: "approve", stepId: currentPendingStep.id })}
            >
              <CheckCircle2 aria-hidden="true" />
              {t("workflows.approvals.card.approve")}
            </Button>
            <Button
              size="sm"
              variant="danger"
              className="flex-1"
              onClick={() => setApprovalAction({ action: "reject", stepId: currentPendingStep.id })}
            >
              <XCircle aria-hidden="true" />
              {t("workflows.approvals.card.reject")}
            </Button>
          </div>
        )}

        {showCancelButton && open && (
          <Button size="sm" onClick={() => setShowCancelDialog(true)} disabled={cancelMutation.isPending}>
            {t("workflows.approvals.card.cancel")}
          </Button>
        )}
      </div>

      {/* Cancel Dialog */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("workflows.approvals.card.cancelDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("workflows.approvals.card.cancelDialog.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("workflows.approvals.card.cancelDialog.back")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancel}>
              {t("workflows.approvals.card.cancelDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Approve/Reject Dialog */}
      {currentPendingStep && (
        <ApproveRejectDialog
          orgId={orgId}
          workflowId={workflow.id}
          step={currentPendingStep}
          action={approvalAction?.action || "approve"}
          open={!!approvalAction}
          onOpenChange={(open) => {
            if (!open) setApprovalAction(null);
          }}
        />
      )}
    </>
  );
}
