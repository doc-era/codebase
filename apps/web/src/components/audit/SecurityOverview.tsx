"use client";

import { useState } from "react";
import { format, formatDistanceToNow, startOfDay, subDays } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Check, FileDown, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge, Button, Panel, PanelEmpty, PanelHeader, SkeletonLine } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import {
  useGenerateComplianceReportMutation,
  useResolveSecurityAlertMutation,
  useSecurityAlertsQuery,
} from "@/hooks/api/audit";
import type { SecurityAlert } from "@/types/audit";
import { ResolveAlertDialog } from "./ResolveAlertDialog";
import { ALERT_SEVERITY, ALERT_TYPE_LABELS } from "./labels";

const PAGE_SIZE = 20;
type StatusFilter = "pending" | "resolved" | "all";
const STATUS: { id: StatusFilter; label: string }[] = [
  { id: "pending", label: "Pendentes" },
  { id: "resolved", label: "Resolvidos" },
  { id: "all", label: "Todos" },
];

const chip = (active: boolean) =>
  cn(
    "inline-flex h-7 items-center rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring",
    active
      ? "border-de-brand bg-de-brand-soft text-de-brand-ink"
      : "border-de-border text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink"
  );

function Stat({ label, value, tone }: { label: string; value: number | undefined; tone?: "danger" }) {
  return (
    <div className="flex flex-col gap-1 px-5 py-4">
      <span className="text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">{label}</span>
      {value === undefined ? (
        <SkeletonLine className="h-7 w-10" />
      ) : (
        <span
          className={cn(
            "font-de-display text-[26px] leading-8 font-semibold tabular-nums",
            tone === "danger" && value > 0 ? "text-de-danger" : "text-de-ink"
          )}
        >
          {value}
        </span>
      )}
    </div>
  );
}

function AlertRow({ alert, onResolve }: { alert: SecurityAlert; onResolve: () => void }) {
  const dateLocale = useDateFnsLocale();
  const sev = ALERT_SEVERITY[alert.severity];
  const resolved = !!alert.resolvedAt;
  return (
    <li className="flex flex-col gap-2 border-t border-de-border px-4 py-3.5 first:border-t-0 sm:flex-row sm:items-start sm:gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={sev?.tone ?? "neutral"}>Gravidade {sev?.label.toLowerCase() ?? alert.severity}</Badge>
          <span className="font-medium">{ALERT_TYPE_LABELS[alert.alertType] ?? alert.alertType}</span>
        </div>
        <p className="m-0 text-[13px] text-de-ink-muted">{alert.description}</p>
        <p className="m-0 text-xs text-de-ink-subtle">
          {alert.memberName ? `${alert.memberName} · ` : ""}
          <span title={format(new Date(alert.createdAt), "dd/MM/yyyy 'às' HH:mm")}>
            {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true, locale: dateLocale })}
          </span>
        </p>
        {resolved && (
          <p className="m-0 mt-1 rounded-de-sm bg-de-surface-sunken px-2.5 py-2 text-xs text-de-ink-muted">
            <span className="font-medium text-de-success">
              <Check className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />
              Resolvido
            </span>
            {alert.resolvedByName ? ` por ${alert.resolvedByName}` : ""}
            {alert.resolvedAt ? ` em ${format(new Date(alert.resolvedAt), "dd/MM/yyyy")}` : ""}
            {alert.resolutionNotes ? `: ${alert.resolutionNotes}` : ""}
          </p>
        )}
      </div>
      {!resolved && (
        <OrganizationPermissionGuard permission="audit.security_alerts.resolve">
          <Button variant="secondary" size="sm" className="self-start" onClick={onResolve}>
            Resolver
          </Button>
        </OrganizationPermissionGuard>
      )}
    </li>
  );
}

function ComplianceReports({ orgId }: { orgId: string }) {
  const [days, setDays] = useState("30");
  const mutation = useGenerateComplianceReportMutation({ organizationId: orgId });
  const run = (standard: "lgpd" | "iso27001" | "soc2") =>
    mutation.mutate({ standard, dateFrom: startOfDay(subDays(new Date(), Number(days) - 1)), dateTo: new Date() });

  return (
    <Panel>
      <PanelHeader
        size="sm"
        title="Relatórios de conformidade"
        description="Reúnem o registro de atividades e os alertas do período no formato pedido por cada norma. O arquivo sai em JSON."
      />
      <div className="flex flex-wrap items-center gap-2 px-5 py-4">
        <select
          aria-label="Período do relatório"
          value={days}
          onChange={(e) => setDays(e.target.value)}
          className="de-select h-8 rounded-de-sm border border-de-border-strong bg-de-surface px-2.5 text-[13px] font-medium text-de-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring"
        >
          <option value="30">Últimos 30 dias</option>
          <option value="90">Últimos 90 dias</option>
          <option value="365">Últimos 12 meses</option>
        </select>
        {(
          [
            ["lgpd", "LGPD"],
            ["iso27001", "ISO 27001"],
            ["soc2", "SOC 2"],
          ] as const
        ).map(([id, label]) => (
          <Button key={id} variant="secondary" size="sm" onClick={() => run(id)} disabled={mutation.isPending}>
            <FileDown strokeWidth={1.75} aria-hidden="true" />
            {label}
          </Button>
        ))}
      </div>
    </Panel>
  );
}

export function SecurityOverview({ orgId }: { orgId: string }) {
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [page, setPage] = useState(1);
  const [resolving, setResolving] = useState<string | null>(null);

  // Counts only need totals, so ask for one row each.
  const { data: pending } = useSecurityAlertsQuery({ organizationId: orgId, resolved: false, limit: 1 });
  const { data: pendingHigh } = useSecurityAlertsQuery({ organizationId: orgId, resolved: false, severity: "high", limit: 1 });
  const { data: resolvedAll } = useSecurityAlertsQuery({ organizationId: orgId, resolved: true, limit: 1 });

  const { data, isLoading, error } = useSecurityAlertsQuery({
    organizationId: orgId,
    resolved: status === "all" ? undefined : status === "resolved",
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const resolveMutation = useResolveSecurityAlertMutation({ organizationId: orgId });

  const alerts = data?.alerts ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const handleResolve = async (alertId: string, notes: string) => {
    try {
      await resolveMutation.mutateAsync({ alertId, resolutionNotes: notes });
      toast.success("Alerta resolvido");
      setResolving(null);
    } catch {
      toast.error("Não foi possível resolver o alerta", { description: "Tente novamente em instantes." });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Panel className="grid grid-cols-3 divide-x divide-de-border">
        <Stat label="Pendentes" value={pending?.total} />
        <Stat label="Gravidade alta" value={pendingHigh?.total} tone="danger" />
        <Stat label="Resolvidos" value={resolvedAll?.total} />
      </Panel>

      <Panel aria-label="Alertas de segurança">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-de-border px-4 py-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="m-0 font-de-display text-base leading-6 font-semibold">Alertas</h2>
            <p className="m-0 text-[13px] text-de-ink-muted">Sinais de uso fora do comum, para alguém da equipe conferir.</p>
          </div>
          <div role="group" aria-label="Filtrar alertas" className="flex gap-1.5">
            {STATUS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={status === s.id}
                className={chip(status === s.id)}
                onClick={() => {
                  setStatus(s.id);
                  setPage(1);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <p role="alert" className="m-0 px-6 py-10 text-center text-de-danger">
            Não foi possível carregar os alertas. Tente novamente em instantes.
          </p>
        ) : isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <SkeletonLine className="h-14 w-full" />
            <SkeletonLine className="h-14 w-full" />
          </div>
        ) : alerts.length === 0 ? (
          <PanelEmpty
            icon={<ShieldCheck strokeWidth={1.75} />}
            title={status === "pending" ? "Nenhum alerta pendente" : status === "resolved" ? "Nenhum alerta resolvido" : "Nenhum alerta"}
          >
            {status === "pending" ? "Quando algo fora do comum for detectado, aparece aqui." : undefined}
          </PanelEmpty>
        ) : (
          <ul className="m-0 list-none p-0">
            {alerts.map((alert) => (
              <AlertRow key={alert.id} alert={alert} onResolve={() => setResolving(alert.id)} />
            ))}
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

      <OrganizationPermissionGuard permission="audit.view">
        <ComplianceReports orgId={orgId} />
      </OrganizationPermissionGuard>

      <ResolveAlertDialog
        alertId={resolving}
        open={!!resolving}
        onOpenChange={(open) => !open && setResolving(null)}
        onResolve={handleResolve}
      />
    </div>
  );
}
