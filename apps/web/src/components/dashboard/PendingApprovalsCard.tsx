"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";
import { ApprovalStatusBadge } from "@/components/workflows/approvals/ApprovalStatusBadge";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

type Props = {
  orgId: string;
};

export const PendingApprovalsCard = ({ orgId }: Props) => {
  const router = useRouter();

  const { data, isLoading } = usePendingApprovalsQuery({
    orgId: orgId,
  });

  const pendingCount = data?.workflows?.length || 0;

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Aprovações Pendentes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          Aprovações Pendentes
        </CardTitle>
        {pendingCount > 0 && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => router.push(`/dashboard/${orgId}/approvals`)}
          >
            Ver todas
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {pendingCount === 0 ? (
          <div className="text-center py-6">
            <CheckCircle2 className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-sm text-muted-foreground">
              Nenhuma aprovação pendente
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {data?.workflows.slice(0, 3).map((workflow) => {
              const currentStep = workflow.currentStep;
              const isOverdue =
                currentStep?.dueAt && new Date(currentStep.dueAt) < new Date();

              return (
                <div
                  key={workflow.id}
                  className="flex items-start gap-3 p-3 border rounded-md hover:bg-muted/50 transition-colors cursor-pointer"
                  onClick={() =>
                    router.push(
                      `/dashboard/${orgId}/documents?itemId=${workflow.document.id}&itemType=document`
                    )
                  }
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">
                      {workflow.document.name}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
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
                      {currentStep && (
                        <span className="text-xs text-muted-foreground">
                          Etapa {currentStep.stepOrder}: {currentStep.stepName}
                        </span>
                      )}
                    </div>
                    {currentStep?.dueAt && (
                      <div
                        className={`flex items-center gap-1 mt-1 text-xs ${
                          isOverdue
                            ? "text-destructive"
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
                          {formatDistanceToNow(new Date(currentStep.dueAt), {
                            addSuffix: true,
                            locale: ptBR,
                          })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
