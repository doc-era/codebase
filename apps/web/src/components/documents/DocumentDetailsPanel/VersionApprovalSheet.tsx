"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ApprovalWorkflow } from "@/types/approval-workflows";
import { ApprovalStatusBadge } from "@/components/workflows/approvals/ApprovalStatusBadge";
import { ApprovalStepsList } from "@/components/workflows/approvals/ApprovalStepsList";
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
import { Progress } from "@/components/ui/progress";

interface VersionApprovalSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workflow: ApprovalWorkflow | undefined;
  versionNumber: number;
  orgId: string;
}

export function VersionApprovalSheet({
  open,
  onOpenChange,
  workflow,
  versionNumber,
}: VersionApprovalSheetProps) {
  if (!workflow) return null;

  const totalSteps = workflow.steps.length;
  const completedSteps = workflow.steps.filter(
    (s) =>
      s.status === "approved" ||
      s.status === "rejected" ||
      s.status === "skipped"
  ).length;
  const progress = (completedSteps / totalSteps) * 100;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto p-6">
        <SheetHeader className="space-y-4">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <SheetTitle className="text-xl flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                Aprovação da Versão {versionNumber}
              </SheetTitle>
              <SheetDescription>
                Detalhes do workflow de aprovação para esta versão do documento
              </SheetDescription>
            </div>
            <ApprovalStatusBadge status={workflow.status} size="lg" />
          </div>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Workflow Info Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Informações do Workflow
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Policy Name */}
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground">
                  Política de Aprovação
                </p>
                <p className="text-sm font-semibold">{workflow.policy.name}</p>
              </div>

              <Separator />

              {/* Version Info */}
              {workflow.version && (
                <>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                      <FileStack className="h-3.5 w-3.5" />
                      Versão
                    </p>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">
                        v{workflow.version.versionNumber}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        Enviado por {workflow.version.uploadedBy.name}
                      </span>
                    </div>
                  </div>
                  <Separator />
                </>
              )}

              {/* Initiated By */}
              <div className="space-y-1">
                <p className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  Iniciado por
                </p>
                <p className="text-sm">{workflow.initiatedBy.name}</p>
              </div>

              <Separator />

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    Data de Início
                  </p>
                  <p className="text-sm">
                    {format(new Date(workflow.createdAt), "dd/MM/yyyy HH:mm", {
                      locale: ptBR,
                    })}
                  </p>
                </div>

                {workflow.completedAt && (
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                      {workflow.status === "approved" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      Data de Conclusão
                    </p>
                    <p className="text-sm">
                      {format(
                        new Date(workflow.completedAt),
                        "dd/MM/yyyy HH:mm",
                        {
                          locale: ptBR,
                        }
                      )}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Progress Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Progresso</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Etapas Concluídas</span>
                <span className="font-medium">
                  {completedSteps} de {totalSteps}
                </span>
              </div>
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground text-center">
                {Math.round(progress)}% concluído
              </p>
            </CardContent>
          </Card>

          {/* Steps Details */}
          <div className="space-y-3">
            <h3 className="text-base font-semibold">Etapas de Aprovação</h3>
            <ApprovalStepsList
              steps={workflow.steps}
              currentStepOrder={workflow.currentStepOrder}
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
