import { useState } from "react";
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
            {isApprove ? "Aprovar esta etapa?" : "Rejeitar esta etapa?"}
          </DialogTitle>
          <DialogDescription>
            {isApprove
              ? "Sua aprovação fica registrada nesta etapa do fluxo, com o comentário, se houver."
              : step.isRequired
                ? "Esta etapa é obrigatória: rejeitá-la encerra o fluxo e o documento fica rejeitado."
                : "A rejeição fica registrada com o seu comentário."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <div className="text-sm">
              <p className="font-medium">Etapa</p>
              <p className="text-muted-foreground">
                {step.stepOrder}. {step.stepName}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="comment">
              Comentário
              {isCommentRequired ? " (obrigatório)" : " (opcional)"}
            </Label>
            <Textarea
              id="comment"
              placeholder={
                isApprove
                  ? "Algo que quem enviou deva saber"
                  : "Explique o que precisa mudar"
              }
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              className="resize-none"
            />
            {isCommentRequired && (
              <p className="text-xs text-de-ink-subtle">O comentário fica registrado no histórico da aprovação.</p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => setOpen(false)}
            disabled={mutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit || mutation.isPending}
            variant={isApprove ? "primary" : "danger"}
          >
            {mutation.isPending ? "Enviando…" : isApprove ? "Aprovar" : "Rejeitar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
