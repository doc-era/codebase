"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { CheckCircle2, FileText } from "lucide-react";
import { Badge, buttonClass, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { getDocumentUrl } from "@/lib/baseUtils";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";

const VISIBLE_ROWS = 3;

export function ApprovalsPanel({ orgId }: { orgId: string }) {
  const dateLocale = useDateFnsLocale();
  const { data, isLoading, isError, refetch, isRefetching } = usePendingApprovalsQuery({ orgId });
  const workflows = data?.workflows ?? [];
  const total = data?.pagination?.total ?? workflows.length;

  return (
    <Panel aria-labelledby="home-aprovacoes">
      <PanelHeader
        size="sm"
        titleId="home-aprovacoes"
        title="Aguardando sua aprovação"
        actions={
          total > 0 ? (
            <Badge tone="info" dot={false} className="font-de-mono">
              {total}
            </Badge>
          ) : undefined
        }
      />
      {isLoading ? (
        <div className="flex flex-col gap-3 px-5 py-4" aria-busy="true" aria-label="Carregando aprovações">
          {[0, 1, 2].map((i) => (
            <SkeletonLine key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : isError && !data ? (
        <PanelError title="Não foi possível carregar as aprovações" onRetry={refetch} retrying={isRefetching} />
      ) : workflows.length === 0 ? (
        <PanelEmpty icon={<CheckCircle2 strokeWidth={1.75} />} title="Tudo em dia">
          Nenhum documento aguarda a sua aprovação.
        </PanelEmpty>
      ) : (
        <>
          <ul className="m-0 list-none p-0">
            {workflows.slice(0, VISIBLE_ROWS).map((workflow) => {
              const step = workflow.currentStep;
              const overdue = step?.dueAt && new Date(step.dueAt) < new Date();
              return (
                <li key={workflow.id} className="flex items-center gap-3 border-t border-de-border px-5 py-3.5 first:border-t-0">
                  <span className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted">
                    <FileText className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-de-ink">{workflow.document.name}</div>
                    <div className="text-xs leading-4 text-de-ink-muted">
                      {step ? `Etapa ${step.stepOrder}: ${step.stepName}` : workflow.policy?.name}
                      {" · "}
                      {overdue ? (
                        <span className="font-medium text-de-danger">
                          prazo vencido {formatDistanceToNow(new Date(step!.dueAt!), { addSuffix: true, locale: dateLocale })}
                        </span>
                      ) : (
                        formatDistanceToNow(new Date(workflow.createdAt), { addSuffix: true, locale: dateLocale })
                      )}
                    </div>
                  </div>
                  <Link
                    href={getDocumentUrl(orgId, workflow.document.id, "document")}
                    className={buttonClass({ variant: "secondary", size: "sm" })}
                    aria-label={`Revisar ${workflow.document.name}`}
                  >
                    Revisar
                  </Link>
                </li>
              );
            })}
          </ul>
          {total > VISIBLE_ROWS && (
            <div className="border-t border-de-border px-5 py-3 text-[13px]">
              <Link href={`/dashboard/${orgId}/approvals`} className="font-medium text-de-brand-ink hover:underline">
                Ver todas as {total} aprovações
              </Link>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
