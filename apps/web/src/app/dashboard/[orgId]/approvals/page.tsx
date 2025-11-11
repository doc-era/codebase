"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  FileText,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";
import { ApprovalStatusBadge } from "@/components/workflows/approvals/ApprovalStatusBadge";
import { ApproveRejectDialog } from "@/components/workflows/approvals/ApproveRejectDialog";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  ApprovalWorkflowStepStatus,
  type PendingApprovalWorkflow,
} from "@/types/approval-workflows";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function ApprovalsPage({ params }: Props) {
  const { orgId } = use(params);
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedWorkflow, setSelectedWorkflow] = useState<{
    workflow: PendingApprovalWorkflow;
    action: "approve" | "reject";
  } | null>(null);

  const { data, isLoading } = usePendingApprovalsQuery({
    orgId: orgId as string,
  });

  const filteredWorkflows = data?.workflows?.filter((workflow) => {
    if (statusFilter === "all") return true;
    return workflow.status === statusFilter;
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "approved":
        return CheckCircle2;
      case "rejected":
        return XCircle;
      case "pending":
      case "in_progress":
        return Clock;
      default:
        return AlertCircle;
    }
  };

  return (
    <WorkflowsFeatureGate orgId={orgId as string}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col @[600px]:flex-row @[600px]:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Aprovações</h1>
            <p className="text-muted-foreground">
              Gerencie as aprovações de documentos
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filtrar por status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="pending">Pendente</SelectItem>
                <SelectItem value="in_progress">Em andamento</SelectItem>
                <SelectItem value="approved">Aprovado</SelectItem>
                <SelectItem value="rejected">Rejeitado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredWorkflows?.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-16 w-16 text-muted-foreground mb-4 opacity-50" />
              <h3 className="text-lg font-medium mb-2">
                Nenhuma aprovação encontrada
              </h3>
              <p className="text-sm text-muted-foreground text-center max-w-md">
                {statusFilter === "all"
                  ? "Não há aprovações pendentes no momento"
                  : `Não há aprovações com status "${statusFilter}"`}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Approvals List */}
        {!isLoading && filteredWorkflows && filteredWorkflows.length > 0 && (
          <div className="space-y-4">
            {filteredWorkflows.map((workflow) => {
              const currentStep = workflow.currentStep;
              const isOverdue =
                currentStep?.dueAt && new Date(currentStep.dueAt) < new Date();
              const StatusIcon = getStatusIcon(workflow.status);

              return (
                <Card
                  key={workflow.id}
                  className="hover:shadow-md transition-shadow"
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className="p-2 rounded-lg bg-muted">
                          <FileText className="h-5 w-5 text-green-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-lg truncate mb-2">
                            {workflow.document.name}
                          </CardTitle>
                          <div className="flex flex-wrap items-center gap-2">
                            <ApprovalStatusBadge
                              status={
                                workflow.status as
                                  | "pending"
                                  | "approved"
                                  | "rejected"
                                  | "in_progress"
                                  | "cancelled"
                              }
                              size="sm"
                            />
                            {workflow.policy && (
                              <Badge variant="outline">
                                {workflow.policy.name}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          router.push(
                            `/dashboard/${orgId}/documents?itemId=${workflow.document.id}&itemType=document`
                          )
                        }
                      >
                        Ver documento
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {/* Current Step Info */}
                      {currentStep && (
                        <div className="flex items-start gap-3 p-3 border rounded-md bg-muted/30">
                          <StatusIcon className="h-5 w-5 mt-0.5 text-muted-foreground" />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">
                              Etapa {currentStep.stepOrder}:{" "}
                              {currentStep.stepName}
                            </p>
                            {currentStep.dueAt && (
                              <div
                                className={`flex items-center gap-1 mt-1 text-xs ${
                                  isOverdue
                                    ? "text-destructive font-medium"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {isOverdue ? (
                                  <AlertCircle className="h-3 w-3" />
                                ) : (
                                  <Clock className="h-3 w-3" />
                                )}
                                <span>
                                  {isOverdue ? "Vencido " : "Vence "}
                                  {formatDistanceToNow(
                                    new Date(currentStep.dueAt),
                                    {
                                      addSuffix: true,
                                      locale: ptBR,
                                    }
                                  )}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      {workflow.status === "pending" ||
                      workflow.status === "in_progress" ? (
                        <div className="flex gap-2 pt-2">
                          <Button
                            size="sm"
                            variant="default"
                            className="flex-1"
                            onClick={() =>
                              setSelectedWorkflow({
                                workflow,
                                action: "approve",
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
                              setSelectedWorkflow({
                                workflow,
                                action: "reject",
                              })
                            }
                          >
                            <XCircle className="h-4 w-4 mr-2" />
                            Rejeitar
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Approve/Reject Dialog */}
        {selectedWorkflow && selectedWorkflow.workflow.currentStep && (
          <ApproveRejectDialog
            orgId={orgId as string}
            workflowId={selectedWorkflow.workflow.id}
            step={{
              id: selectedWorkflow.workflow.currentStep.id,
              stepOrder: selectedWorkflow.workflow.currentStep.stepOrder,
              stepName: selectedWorkflow.workflow.currentStep.stepName,
              status: ApprovalWorkflowStepStatus.PENDING,
              isRequired: true,
              dueAt: selectedWorkflow.workflow.currentStep.dueAt,
              completedAt: null,
              actions: [],
            }}
            action={selectedWorkflow.action}
          />
        )}
      </div>
    </WorkflowsFeatureGate>
  );
}
