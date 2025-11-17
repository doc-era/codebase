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
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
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
        <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
          {/* Gradiente sutil de fundo */}
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
          
          <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
            <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
                <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                  Aprovações
                </span>
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                Gerencie as aprovações de documentos
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full @[600px]:w-[180px] shadow-sm transition-all duration-200 hover:shadow-md">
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
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} variant="elevated" className="p-4 sm:p-6">
                <div className="space-y-4">
                  <div className="flex items-start gap-3 sm:gap-4">
                    <Skeleton variant="circular" className="h-10 w-10 sm:h-12 sm:w-12 flex-shrink-0" />
                    <div className="flex-1 space-y-2 sm:space-y-3">
                      <Skeleton variant="text" className="h-5 sm:h-6 w-3/4" />
                      <div className="flex gap-2">
                        <Skeleton variant="rectangular" className="h-5 w-20 rounded-full" />
                        <Skeleton variant="rectangular" className="h-5 w-24 rounded-full" />
                      </div>
                    </div>
                    <Skeleton variant="rectangular" className="h-9 w-28 sm:w-32 rounded-md" />
                  </div>
                  <div className="ml-[52px] sm:ml-[64px] space-y-2">
                    <Skeleton variant="text" className="h-4 w-full" />
                    <Skeleton variant="text" className="h-4 w-2/3" />
                  </div>
                  <div className="ml-[52px] sm:ml-[64px] flex gap-2">
                    <Skeleton variant="rectangular" className="h-9 flex-1 rounded-md" />
                    <Skeleton variant="rectangular" className="h-9 flex-1 rounded-md" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredWorkflows?.length === 0 && (
          <div className="py-8 sm:py-12">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileText className="h-8 w-8 sm:h-10 sm:w-10" />
                </EmptyMedia>
                <EmptyTitle>Nenhuma aprovação encontrada</EmptyTitle>
                <EmptyDescription>
                  {statusFilter === "all"
                    ? "Não há aprovações pendentes no momento"
                    : `Não há aprovações com status "${statusFilter}"`}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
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
                  variant="elevated"
                  className="group relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5"
                >
                  {/* Gradiente sutil de fundo no hover */}
                  <div className="absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-300 group-hover:opacity-100 from-primary/5 via-transparent to-primary/5" />
                  
                  <CardHeader className="relative">
                    <div className="flex flex-col @[600px]:flex-row @[600px]:items-start @[600px]:justify-between gap-3 sm:gap-4">
                      <div className="flex items-start gap-3 sm:gap-4 flex-1 min-w-0">
                        <div className="p-2 sm:p-2.5 rounded-lg bg-muted/50 group-hover:bg-muted transition-colors duration-200 flex-shrink-0">
                          <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-green-500 transition-colors duration-200 group-hover:text-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-base sm:text-lg md:text-xl truncate mb-2 sm:mb-3">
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
                              <Badge variant="outline" className="shadow-sm">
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
                        className="w-full @[600px]:w-auto shadow-sm transition-all duration-200 hover:shadow-md"
                      >
                        Ver documento
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="relative">
                    <div className="space-y-4">
                      {/* Current Step Info */}
                      {currentStep && (
                        <div className="flex items-start gap-3 p-3 sm:p-3.5 border rounded-lg bg-muted/30 group-hover:bg-muted/50 transition-all duration-200">
                          <StatusIcon className="h-5 w-5 mt-0.5 text-muted-foreground group-hover:text-foreground transition-colors duration-200 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm sm:text-base">
                              Etapa {currentStep.stepOrder}:{" "}
                              {currentStep.stepName}
                            </p>
                            {currentStep.dueAt && (
                              <div
                                className={`flex items-center gap-1.5 mt-1.5 text-xs sm:text-sm ${
                                  isOverdue
                                    ? "text-destructive font-medium"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {isOverdue ? (
                                  <AlertCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                ) : (
                                  <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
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
                        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-2">
                          <Button
                            size="sm"
                            variant="default"
                            className="flex-1 shadow-sm transition-all duration-200 hover:shadow-md"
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
                            className="flex-1 shadow-sm transition-all duration-200 hover:shadow-md"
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
