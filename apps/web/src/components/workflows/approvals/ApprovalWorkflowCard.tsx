import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ApprovalWorkflow,
  ApprovalWorkflowStatus,
  ApprovalWorkflowStepStatus,
} from "@/types/approval-workflows";
import { ApprovalStatusBadge } from "./ApprovalStatusBadge";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  User,
  Calendar,
  FileText,
  FileStack,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [approvalAction, setApprovalAction] = useState<{
    action: "approve" | "reject";
    stepId: string;
  } | null>(null);
  const cancelMutation = useCancelWorkflowMutation();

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

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText size={18} />
                {workflow.policy.name}
              </CardTitle>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                {workflow.version && (
                  <div className="flex items-center gap-1">
                    <FileStack size={14} />
                    Versão {workflow.version.versionNumber}
                  </div>
                )}
                <div className="flex items-center gap-1">
                  <User size={14} />
                  {workflow.initiatedBy.name}
                </div>
                <div className="flex items-center gap-1">
                  <Calendar size={14} />
                  {format(new Date(workflow.createdAt), "dd/MM/yyyy HH:mm", {
                    locale: ptBR,
                  })}
                </div>
              </div>
            </div>
            <ApprovalStatusBadge status={workflow.status} />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progresso</span>
              <span className="font-medium">
                {completedSteps} de {totalSteps} etapas
              </span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Etapas:</p>
            <div className="space-y-1">
              {workflow.steps.map((step) => (
                <div
                  key={step.id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-muted-foreground">
                    {step.stepOrder}. {step.stepName}
                  </span>
                  <ApprovalStatusBadge status={step.status} size="sm" />
                </div>
              ))}
            </div>
          </div>

          {/* Approval Actions */}
          {showApprovalActions &&
            currentPendingStep &&
            (workflow.status === ApprovalWorkflowStatus.PENDING ||
              workflow.status === ApprovalWorkflowStatus.IN_PROGRESS) && (
              <div className="flex gap-2 pt-2">
                <Button
                  size="sm"
                  variant="default"
                  className="flex-1"
                  onClick={() =>
                    setApprovalAction({
                      action: "approve",
                      stepId: currentPendingStep.id,
                    })
                  }
                >
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Aprovar
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="flex-1"
                  onClick={() =>
                    setApprovalAction({
                      action: "reject",
                      stepId: currentPendingStep.id,
                    })
                  }
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Rejeitar
                </Button>
              </div>
            )}

          {/* Cancel Button */}
          {showCancelButton &&
            (workflow.status === ApprovalWorkflowStatus.PENDING ||
              workflow.status === ApprovalWorkflowStatus.IN_PROGRESS) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCancelDialog(true)}
                disabled={cancelMutation.isPending}
                className="w-full"
              >
                Cancelar Workflow
              </Button>
            )}
        </CardContent>
      </Card>

      {/* Cancel Dialog */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar Workflow</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja cancelar este workflow de aprovação? Esta
              ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancel}>
              Cancelar Workflow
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
