"use client";

import { use, useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { ChevronRight, Layers } from "lucide-react";
import { Badge, Meter, Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import { SignaturesShell, Pager, chipClass } from "@/components/signatures/SignaturesShell";
import { statusOf } from "@/components/signatures/status";
import { useListSignatureBatchesQuery } from "@/hooks/api/signatures/use-list-signature-batches.query";

type Props = { params: Promise<{ orgId: string }> };
type Status = "pending" | "in_progress" | "completed" | "cancelled";

const PAGE_SIZE = 20;
const FILTERS: { id: Status | "all"; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "pending", label: "Aguardando" },
  { id: "in_progress", label: "Em andamento" },
  { id: "completed", label: "Concluídos" },
  { id: "cancelled", label: "Cancelados" },
];

export default function SignatureBatchesPage({ params }: Props) {
  const dateLocale = useDateFnsLocale();
  const { orgId } = use(params);
  const [status, setStatus] = useState<Status | "all">("all");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useListSignatureBatchesQuery({
    organizationId: orgId,
    page,
    limit: PAGE_SIZE,
    status: status === "all" ? undefined : status,
  });
  const batches = data?.batches ?? [];

  return (
    <SignaturesShell orgId={orgId}>
      <Panel aria-label="Lotes de assinatura">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-de-border px-4 py-3">
          <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={status === f.id}
                className={chipClass(status === f.id)}
                onClick={() => {
                  setStatus(f.id);
                  setPage(1);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-de-ink-subtle">Lotes são criados em Documentos → Assinatura em lote.</span>
        </div>

        {isError ? (
          <p role="alert" className="m-0 px-6 py-10 text-center text-de-danger">
            Não foi possível carregar os lotes. Tente novamente em instantes.
          </p>
        ) : isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <SkeletonLine key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : batches.length === 0 ? (
          <PanelEmpty icon={<Layers strokeWidth={1.75} />} title="Nenhum lote">
            {status === "all"
              ? "Um lote pede a mesma assinatura em vários documentos de uma vez."
              : "Nenhum lote nesta situação."}
          </PanelEmpty>
        ) : (
          <ul className="m-0 list-none p-0">
            {batches.map((b) => {
              const st = statusOf(b.status);
              const done = b.statistics.completed;
              const pct = b.totalDocuments ? Math.round((done / b.totalDocuments) * 100) : 0;
              return (
                <li key={b.id} className="border-t border-de-border first:border-t-0">
                  <Link
                    href={`/dashboard/${orgId}/signatures/batches/${b.id}`}
                    className="flex items-center gap-4 px-4 py-3 hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-de-focus-ring"
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-brand-soft text-de-brand-ink"
                    >
                      <Layers className="size-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 truncate font-medium">
                        {b.totalDocuments} {b.totalDocuments === 1 ? "documento" : "documentos"}
                      </p>
                      <p className="m-0 truncate text-xs leading-5 text-de-ink-subtle">
                        por {b.createdBy.firstName} {b.createdBy.lastName}{" "}
                        {formatDistanceToNow(new Date(b.createdAt), { addSuffix: true, locale: dateLocale })}
                      </p>
                    </div>
                    <div className="hidden w-[180px] shrink-0 flex-col gap-1 sm:flex">
                      <Meter value={pct} label={`${done} de ${b.totalDocuments} concluídos`} />
                      <span className="text-xs text-de-ink-muted tabular-nums">
                        {done} de {b.totalDocuments} concluídos
                      </span>
                    </div>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    <ChevronRight className="size-4 shrink-0 text-de-ink-subtle" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <Pager page={page} totalPages={data?.totalPages ?? 1} onPage={setPage} />
      </Panel>
    </SignaturesShell>
  );
}
