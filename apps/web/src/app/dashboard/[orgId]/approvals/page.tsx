"use client";

import { use, useState } from "react";
import Link from "next/link";
import { differenceInCalendarDays, formatDistanceToNow } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Check, CheckCheck, FileText, X } from "lucide-react";
import { Badge, Button, Panel, PanelEmpty, SkeletonLine, type BadgeTone } from "@/components/de";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";
import { ApproveRejectDialog } from "@/components/workflows/approvals/ApproveRejectDialog";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { ApprovalWorkflowStepStatus, type PendingApprovalWorkflow } from "@/types/approval-workflows";

type Props = {
  params: Promise<{ orgId: string }>;
};

const PAGE_SIZE = 20;

function dueBadge(dueAt: string | null): { tone: BadgeTone; label: string } | null {
  if (!dueAt) return null;
  const days = differenceInCalendarDays(new Date(dueAt), new Date());
  if (days < 0) return { tone: "danger", label: days === -1 ? "Venceu ontem" : `Venceu há ${-days} dias` };
  if (days === 0) return { tone: "danger", label: "Vence hoje" };
  if (days === 1) return { tone: "warning", label: "Vence amanhã" };
  return { tone: days <= 3 ? "warning" : "neutral", label: `Vence em ${days} dias` };
}

/**
 * "Aguardando você": approval steps assigned to a role the member has, in
 * flows still in progress, that the member has not acted on yet (that is all
 * the API's pending list returns).
 */
export default function ApprovalsPage({ params }: Props) {
  const dateLocale = useDateFnsLocale();
  const { orgId } = use(params);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<{ workflow: PendingApprovalWorkflow; action: "approve" | "reject" } | null>(
    null
  );

  const { data, isLoading, isError } = usePendingApprovalsQuery({ orgId, page, limit: PAGE_SIZE });
  const workflows = data?.workflows ?? [];
  const total = data?.pagination.total ?? 0;
  const totalPages = data?.pagination.totalPages ?? 1;
  const overdue = workflows.filter((w) => w.currentStep?.dueAt && new Date(w.currentStep.dueAt) < new Date()).length;

  return (
    <WorkflowsFeatureGate orgId={orgId} errorVariant="panel">
      <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold">Aprovações</h1>
          <p className="m-0 max-w-[68ch] text-de-ink-muted">
            Documentos esperando a sua aprovação. Aparecem aqui as etapas atribuídas a um cargo que você tem.
          </p>
        </div>

        <Panel aria-label="Aprovações aguardando você">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-de-border px-4 py-3">
            <h2 className="m-0 font-de-display text-base leading-6 font-semibold">Aguardando você</h2>
            {!isLoading && !isError && (
              <span className="font-de-mono text-xs text-de-ink-muted">
                {total} {total === 1 ? "documento" : "documentos"}
                {overdue > 0 && <span className="text-de-danger"> · {overdue} com prazo vencido nesta página</span>}
              </span>
            )}
          </div>

          {isError ? (
            <p role="alert" className="m-0 px-6 py-10 text-center text-de-danger">
              Não foi possível carregar as aprovações. Tente novamente em instantes.
            </p>
          ) : isLoading ? (
            <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando aprovações">
              {[0, 1, 2].map((i) => (
                <SkeletonLine key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : workflows.length === 0 ? (
            <PanelEmpty icon={<CheckCheck strokeWidth={1.75} />} title="Nada esperando você">
              Quando um documento chegar a uma etapa de um cargo seu, ele aparece aqui.
            </PanelEmpty>
          ) : (
            <ul className="m-0 list-none p-0">
              {workflows.map((workflow) => {
                const step = workflow.currentStep;
                const due = dueBadge(step?.dueAt ?? null);
                return (
                  <li
                    key={workflow.id}
                    className="flex flex-col gap-3 border-t border-de-border px-4 py-3.5 first:border-t-0 md:flex-row md:items-center md:gap-4"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted"
                      >
                        <FileText className="size-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Link
                            href={`/dashboard/${orgId}/documents?itemId=${workflow.document.id}&itemType=document`}
                            className="truncate rounded-de-xs font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
                          >
                            {workflow.document.name}
                          </Link>
                          {due && <Badge tone={due.tone}>{due.label}</Badge>}
                        </div>
                        <p className="m-0 truncate text-xs leading-5 text-de-ink-subtle">
                          {step ? `Etapa ${step.stepOrder}: ${step.stepName}` : "Etapa atual"}
                          {workflow.policy ? ` · ${workflow.policy.name}` : ""}
                          {" · enviado por "}
                          {workflow.initiatedBy?.name ?? "alguém"}{" "}
                          {formatDistanceToNow(new Date(workflow.createdAt), { addSuffix: true, locale: dateLocale })}
                        </p>
                      </div>
                    </div>
                    {step && (
                      <div className="flex shrink-0 gap-2 pl-11 md:pl-0">
                        <Button size="sm" variant="secondary" onClick={() => setSelected({ workflow, action: "reject" })}>
                          <X strokeWidth={1.75} aria-hidden="true" />
                          Rejeitar
                        </Button>
                        <Button size="sm" variant="primary" onClick={() => setSelected({ workflow, action: "approve" })}>
                          <Check strokeWidth={1.75} aria-hidden="true" />
                          Aprovar
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 border-t border-de-border px-4 py-3">
              <span className="text-xs text-de-ink-muted tabular-nums">
                Página {page} de {totalPages}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>
                  Anterior
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
                  Próxima
                </Button>
              </div>
            </div>
          )}
        </Panel>

        {selected?.workflow.currentStep && (
          <ApproveRejectDialog
            key={`${selected.workflow.id}-${selected.action}`}
            orgId={orgId}
            workflowId={selected.workflow.id}
            step={{
              id: selected.workflow.currentStep.id,
              stepOrder: selected.workflow.currentStep.stepOrder,
              stepName: selected.workflow.currentStep.stepName,
              status: ApprovalWorkflowStepStatus.PENDING,
              isRequired: selected.workflow.currentStep.isRequired ?? true,
              dueAt: selected.workflow.currentStep.dueAt,
              completedAt: null,
              actions: [],
            }}
            action={selected.action}
            open
            onOpenChange={(open) => !open && setSelected(null)}
          />
        )}
      </div>
    </WorkflowsFeatureGate>
  );
}
