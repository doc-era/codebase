"use client";

import { useState } from "react";
import { Receipt } from "lucide-react";
import { useListPaymentsQuery } from "@/hooks/api/admin/payments/use-list-payments.query";
import { PaymentStatus } from "@/types/subscription";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Badge, type BadgeTone, Panel, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import { NativeSelect, PageHeader, tdClass, thClass } from "@/components/customers/ui";
import { Pager } from "@/components/signatures/SignaturesShell";

const statusTones: Record<PaymentStatus, BadgeTone> = {
  pending: "warning",
  paid: "success",
  failed: "danger",
  refunded: "warning",
  canceled: "neutral",
};

const statusLabels: Record<PaymentStatus, string> = {
  pending: "Pendente",
  paid: "Pago",
  failed: "Falhou",
  refunded: "Reembolsado",
  canceled: "Cancelado",
};

export default function AdminPaymentsPage() {
  const dateLocale = useDateFnsLocale();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string>("all");

  const { data, isLoading, isError, refetch, isRefetching } = useListPaymentsQuery({
    page,
    limit: 10,
    status: status === "all" ? undefined : (status as PaymentStatus),
  });

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink">
      <PageHeader title="Pagamentos" description="Histórico de pagamentos das assinaturas" />

      <Panel aria-label="Lista de pagamentos">
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <NativeSelect aria-label="Filtrar por status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Status: todos</option>
            <option value="pending">Pendente</option>
            <option value="paid">Pago</option>
            <option value="failed">Falhou</option>
            <option value="refunded">Reembolsado</option>
            <option value="canceled">Cancelado</option>
          </NativeSelect>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label="Carregando pagamentos">
            {[0, 1, 2].map((i) => (
              <SkeletonLine key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError && !data ? (
          <PanelError title="Não foi possível carregar os pagamentos" onRetry={refetch} retrying={isRefetching} />
        ) : !data || data.data.length === 0 ? (
          <PanelEmpty icon={<Receipt strokeWidth={1.75} />} title="Nenhum pagamento encontrado" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={thClass}>Organização</th>
                    <th className={thClass}>Valor</th>
                    <th className={thClass}>Status</th>
                    <th className={thClass}>Método</th>
                    <th className={thClass}>Data</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((payment) => (
                    <tr key={payment.id} className="hover:bg-de-surface-hover">
                      <td className={`${tdClass} font-medium`}>{payment.subscription?.organization?.name || "-"}</td>
                      <td className={`${tdClass} font-de-mono tabular-nums`}>
                        {new Intl.NumberFormat("pt-BR", {
                          style: "currency",
                          currency: payment.currency,
                        }).format(payment.amount)}
                      </td>
                      <td className={tdClass}>
                        <Badge tone={statusTones[payment.status]}>{statusLabels[payment.status]}</Badge>
                      </td>
                      <td className={`${tdClass} text-de-ink-muted`}>{payment.paymentMethod || payment.paymentProvider}</td>
                      <td className={`${tdClass} text-de-ink-muted`}>
                        {format(new Date(payment.createdAt), "P", {
                          locale: dateLocale,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} totalPages={data.meta.totalPages} onPage={(p) => setPage(Math.max(1, p))} />
          </>
        )}
      </Panel>
    </div>
  );
}
