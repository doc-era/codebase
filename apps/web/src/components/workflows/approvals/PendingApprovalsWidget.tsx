import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";
import { CheckCircle, Clock, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";

interface PendingApprovalsWidgetProps {
  orgId: string;
}

export function PendingApprovalsWidget({ orgId }: PendingApprovalsWidgetProps) {
  const router = useRouter();
  const { data, isLoading } = usePendingApprovalsQuery({
    orgId,
    limit: 5,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle size={20} />
            Aprovações Pendentes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  const workflows = data?.workflows || [];
  const total = data?.pagination.total || 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CheckCircle size={20} />
            Aprovações Pendentes
          </CardTitle>
          {total > 0 && (
            <Badge variant="secondary" className="text-sm">
              {total}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {workflows.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <CheckCircle size={48} className="mx-auto mb-2 opacity-50" />
            <p className="text-sm">Nenhuma aprovação pendente</p>
          </div>
        ) : (
          <>
            {workflows.map((workflow) => (
              <div
                key={workflow.id}
                className="p-3 rounded-lg border hover:bg-accent/50 transition-colors cursor-pointer"
                onClick={() =>
                  router.push(
                    `/dashboard/${orgId}/documents/${workflow.document.id}`
                  )
                }
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-start gap-2 flex-1">
                    <FileText
                      size={16}
                      className="mt-0.5 text-muted-foreground"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">
                        {workflow.document.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {workflow.policy.name}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock size={12} />
                    <span>
                      Etapa {workflow.currentStep.stepOrder}:{" "}
                      {workflow.currentStep.stepName}
                    </span>
                  </div>
                  {workflow.currentStep.dueAt && (
                    <span>
                      Prazo:{" "}
                      {format(
                        new Date(workflow.currentStep.dueAt),
                        "dd/MM/yyyy",
                        {
                          locale: ptBR,
                        }
                      )}
                    </span>
                  )}
                </div>
              </div>
            ))}
            {total > workflows.length && (
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() =>
                  router.push(`/dashboard/${orgId}/workflows/approvals`)
                }
              >
                Ver todas ({total})
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
