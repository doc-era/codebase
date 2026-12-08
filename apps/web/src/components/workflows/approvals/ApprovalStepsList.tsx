import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ApprovalWorkflowStep,
  ApprovalAction,
} from "@/types/approval-workflows";
import { ApprovalStatusBadge } from "./ApprovalStatusBadge";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { User, MessageSquare, Clock, CheckCircle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface ApprovalStepsListProps {
  steps: ApprovalWorkflowStep[];
  currentStepOrder: number;
}

function ActionItem({ action }: { action: ApprovalAction }) {
  const isApproved = action.action === "approved";
  const Icon = isApproved ? CheckCircle : XCircle;

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
      <Icon
        size={18}
        className={isApproved ? "text-de-success" : "text-de-danger"}
      />
      <div className="flex-1 space-y-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User size={14} />
            <span className="font-medium text-sm">{action.approver.name}</span>
          </div>
          <span className="text-xs text-muted-foreground">
            {format(new Date(action.actionAt), "dd/MM/yyyy HH:mm", {
              locale: ptBR,
            })}
          </span>
        </div>
        {action.comment && (
          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <MessageSquare size={14} className="mt-0.5" />
            <p>{action.comment}</p>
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
  return (
    <Card className={isCurrent ? "border-primary shadow-md" : ""}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-base flex items-center gap-2">
              <span className="text-muted-foreground">
                Etapa {step.stepOrder}:
              </span>
              {step.stepName}
            </CardTitle>
            <div className="flex items-center gap-2">
              {step.isRequired && (
                <Badge variant="outline" className="text-xs">
                  Obrigatória
                </Badge>
              )}
              {isCurrent && (
                <Badge variant="default" className="text-xs">
                  Etapa Atual
                </Badge>
              )}
            </div>
          </div>
          <ApprovalStatusBadge status={step.status} size="sm" />
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {step.dueAt && step.status === "pending" && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock size={14} />
            <span>
              Prazo:{" "}
              {format(new Date(step.dueAt), "dd/MM/yyyy HH:mm", {
                locale: ptBR,
              })}
            </span>
          </div>
        )}

        {step.actions.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-sm font-medium">Ações:</p>
              <div className="space-y-2">
                {step.actions.map((action) => (
                  <ActionItem key={action.id} action={action} />
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function ApprovalStepsList({
  steps,
  currentStepOrder,
}: ApprovalStepsListProps) {
  return (
    <div className="space-y-4">
      {steps.map((step) => (
        <StepItem
          key={step.id}
          step={step}
          isCurrent={step.stepOrder === currentStepOrder}
        />
      ))}
    </div>
  );
}
