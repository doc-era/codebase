import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/de";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApproveStepMutation } from "@/hooks/api/workflows/approvals/use-approve-step.mutation";
import { useRejectStepMutation } from "@/hooks/api/workflows/approvals/use-reject-step.mutation";
import { ApprovalWorkflowStep } from "@/types/approval-workflows";

interface ApproveRejectDialogProps {
  orgId: string;
  workflowId: string;
  step: ApprovalWorkflowStep;
  action: "approve" | "reject";
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function ApproveRejectDialog({
  orgId,
  workflowId,
  step,
  action,
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: ApproveRejectDialogProps) {
  const t = useTranslations();
  const [internalOpen, setInternalOpen] = useState(false);
  const [comment, setComment] = useState("");

  // Use controlled or internal state
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const approveMutation = useApproveStepMutation();
  const rejectMutation = useRejectStepMutation();

  const isApprove = action === "approve";
  const mutation = isApprove ? approveMutation : rejectMutation;

  const handleSubmit = () => {
    if (isApprove) {
      approveMutation.mutate(
        {
          orgId,
          workflowId,
          stepId: step.id,
          data: comment ? { comment } : undefined,
        },
        {
          onSuccess: () => {
            setOpen(false);
            setComment("");
          },
        }
      );
    } else {
      if (!comment.trim()) return;

      rejectMutation.mutate(
        {
          orgId,
          workflowId,
          stepId: step.id,
          data: { comment },
        },
        {
          onSuccess: () => {
            setOpen(false);
            setComment("");
          },
        }
      );
    }
  };

  const isCommentRequired = !isApprove;
  const canSubmit = isApprove || comment.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="font-de-sans">
        <DialogHeader>
          <DialogTitle className="font-de-display">
            {isApprove
              ? t("workflows.approvals.decision.approveTitle")
              : t("workflows.approvals.decision.rejectTitle")}
          </DialogTitle>
          <DialogDescription>
            {isApprove
              ? t("workflows.approvals.decision.approveDescription")
              : step.isRequired
                ? t("workflows.approvals.decision.rejectRequiredDescription")
                : t("workflows.approvals.decision.rejectDescription")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <div className="text-sm">
              <p className="font-medium">{t("workflows.approvals.decision.step")}</p>
              <p className="text-muted-foreground">
                {t("workflows.approvals.decision.stepName", { order: step.stepOrder, name: step.stepName })}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="comment">
              {isCommentRequired
                ? t("workflows.approvals.decision.commentRequired")
                : t("workflows.approvals.decision.commentOptional")}
            </Label>
            <Textarea
              id="comment"
              placeholder={
                isApprove
                  ? t("workflows.approvals.decision.approvePlaceholder")
                  : t("workflows.approvals.decision.rejectPlaceholder")
              }
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              className="resize-none"
            />
            {isCommentRequired && (
              <p className="text-xs text-de-ink-subtle">{t("workflows.approvals.decision.historyNote")}</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => setOpen(false)}
            disabled={mutation.isPending}
          >
            {t("workflows.approvals.decision.cancel")}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit || mutation.isPending}
            variant={isApprove ? "primary" : "danger"}
          >
            {mutation.isPending
              ? t("workflows.approvals.decision.submitting")
              : isApprove
                ? t("workflows.approvals.decision.approve")
                : t("workflows.approvals.decision.reject")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
