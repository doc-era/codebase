"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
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
          <Empty className="py-8 sm:py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <CheckCircle2 className="h-6 w-6 sm:h-8 sm:w-8 text-green-600 dark:text-green-500" />
              </EmptyMedia>
              <EmptyTitle>Tudo em dia!</EmptyTitle>
              <EmptyDescription>
                Nenhuma aprovação pendente no momento
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="space-y-2 sm:space-y-3">
            {data?.workflows.slice(0, 3).map((workflow) => {
              const currentStep = workflow.currentStep;
              const isOverdue =
                currentStep?.dueAt && new Date(currentStep.dueAt) < new Date();

              return (
                <div
                  key={workflow.id}
                  className="flex items-start gap-3 p-3 sm:p-3.5 border rounded-lg hover:bg-muted/50 active:bg-muted transition-all duration-200 cursor-pointer group"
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
