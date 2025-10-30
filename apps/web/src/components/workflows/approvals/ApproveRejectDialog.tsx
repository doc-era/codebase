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
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useApproveStepMutation } from "@/hooks/api/workflows/approvals/use-approve-step.mutation";
import { useRejectStepMutation } from "@/hooks/api/workflows/approvals/use-reject-step.mutation";
import { CheckCircle, XCircle } from "lucide-react";
import { ApprovalWorkflowStep } from "@/types/approval-workflows";

interface ApproveRejectDialogProps {
  orgId: string;
  workflowId: string;
  step: ApprovalWorkflowStep;
  action: "approve" | "reject";
  trigger?: React.ReactNode;
}

export function ApproveRejectDialog({
  orgId,
  workflowId,
  step,
  action,
  trigger,
}: ApproveRejectDialogProps) {
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");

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
      <DialogTrigger asChild>
        {trigger || (
          <Button variant={isApprove ? "default" : "destructive"} size="sm">
            {isApprove ? (
              <>
                <CheckCircle className="mr-2" size={16} />
                Aprovar
              </>
            ) : (
              <>
                <XCircle className="mr-2" size={16} />
                Rejeitar
              </>
            )}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isApprove ? "Aprovar Etapa" : "Rejeitar Etapa"}
          </DialogTitle>
          <DialogDescription>
            {isApprove
              ? "Você está prestes a aprovar esta etapa do workflow."
              : step.isRequired
                ? "Atenção: Esta etapa é obrigatória. Rejeitá-la cancelará todo o workflow de aprovação."
                : "Você está prestes a rejeitar esta etapa do workflow."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <div className="text-sm">
              <p className="font-medium">Etapa:</p>
              <p className="text-muted-foreground">
                {step.stepOrder}. {step.stepName}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="comment">
              Comentário
              {isCommentRequired && (
                <span className="text-red-500 ml-1">*</span>
              )}
            </Label>
            <Textarea
              id="comment"
              placeholder={
                isApprove
                  ? "Adicione um comentário opcional..."
                  : "Explique o motivo da rejeição (obrigatório)"
              }
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={4}
              className="resize-none"
            />
            {isCommentRequired && (
              <p className="text-xs text-muted-foreground">
                Um comentário é obrigatório para rejeições
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={mutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!canSubmit || mutation.isPending}
            variant={isApprove ? "default" : "destructive"}
          >
            {mutation.isPending
              ? "Processando..."
              : isApprove
                ? "Confirmar Aprovação"
                : "Confirmar Rejeição"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
