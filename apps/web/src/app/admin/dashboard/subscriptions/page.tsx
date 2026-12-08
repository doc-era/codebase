"use client";

import { useState } from "react";
import { useListSubscriptionsQuery } from "@/hooks/api/admin/subscriptions/use-list-subscriptions.query";
import { SubscriptionsTable } from "@/components/admin/subscriptions/SubscriptionsTable";
import { SubscriptionStatus } from "@/types/subscription";
import { Panel, PanelError, SkeletonLine } from "@/components/de";
import { NativeSelect, PageHeader, SearchField } from "@/components/customers/ui";
import { Pager } from "@/components/signatures/SignaturesShell";

export default function AdminSubscriptionsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");

  const { data, isLoading, isError, refetch, isRefetching } = useListSubscriptionsQuery({
    page,
    limit: 10,
    search: search || undefined,
    status: status === "all" ? undefined : (status as SubscriptionStatus),
  });

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader title="Assinaturas" description="Gerencie as assinaturas das organizações" />

      <Panel aria-label="Lista de assinaturas">
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <SearchField
            value={search}
            onChange={setSearch}
            label="Buscar por organização"
            placeholder="Buscar por organização..."
          />
          <NativeSelect aria-label="Filtrar por status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Status: todos</option>
            <option value="trial">Trial</option>
            <option value="active">Ativa</option>
            <option value="past_due">Vencida</option>
            <option value="canceled">Cancelada</option>
            <option value="paused">Pausada</option>
          </NativeSelect>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando assinaturas">
            {[0, 1, 2].map((i) => (
              <SkeletonLine key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title="Não foi possível carregar as assinaturas" onRetry={refetch} retrying={isRefetching} />
        ) : (
          <>
            <SubscriptionsTable subscriptions={data?.data || []} />
            {data && <Pager page={page} totalPages={data.meta.totalPages} onPage={(p) => setPage(Math.max(1, p))} />}
          </>
        )}
      </Panel>
    </div>
  );
}
