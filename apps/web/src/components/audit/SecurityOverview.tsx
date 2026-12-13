"use client";

import { useState } from "react";
import { format, formatDistanceToNow, startOfDay, subDays } from "date-fns";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { useDateTime } from "@/i18n/use-date-time";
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
import { alertSeverityBadge, alertTypeLabel } from "./labels";

const PAGE_SIZE = 20;
type StatusFilter = "pending" | "resolved" | "all";
const STATUS: { id: StatusFilter; labelKey: MessageKey }[] = [
  { id: "pending", labelKey: "audit.security.status.pending" },
  { id: "resolved", labelKey: "audit.security.status.resolved" },
  { id: "all", labelKey: "audit.security.status.all" },
];

/** Standards are named the same in every language. */
const STANDARDS = [
  ["lgpd", "LGPD"],
  ["iso27001", "ISO 27001"],
  ["soc2", "SOC 2"],
] as const;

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

/**
 * An alert's text in the viewer's language: its `audit.alerts.*` key with the
 * stored params. Alerts raised before keys existed, an unknown key or params
 * that no longer fit show the text stored with the alert (Portuguese).
 */
function useAlertDescription() {
  const t = useTranslations();
  return (alert: SecurityAlert) => {
    const key = alert.descriptionKey;
    if (!key || !key.startsWith("audit.alerts.") || !t.has(key as MessageKey)) return alert.description;
    try {
      return t(key as MessageKey, alert.descriptionParams ?? {});
    } catch {
      return alert.description;
    }
  };
}

function AlertRow({ alert, onResolve }: { alert: SecurityAlert; onResolve: () => void }) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const dateTime = useDateTime();
  const describe = useAlertDescription();
  const sev = alertSeverityBadge(t, alert.severity);
  const resolved = !!alert.resolvedAt;
  return (
    <li className="flex flex-col gap-2 border-t border-de-border px-4 py-3.5 first:border-t-0 sm:flex-row sm:items-start sm:gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={sev.tone}>{sev.label}</Badge>
          <span className="font-medium">{alertTypeLabel(t, alert.alertType)}</span>
        </div>
        <p className="m-0 text-[13px] text-de-ink-muted">{describe(alert)}</p>
        <p className="m-0 text-xs text-de-ink-subtle">
          {alert.memberName ? t("audit.security.memberPrefix", { name: alert.memberName }) : ""}
          <span title={dateTime(alert.createdAt)}>
            {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true, locale: dateLocale })}
          </span>
        </p>
        {resolved && (
          <p className="m-0 mt-1 rounded-de-sm bg-de-surface-sunken px-2.5 py-2 text-xs text-de-ink-muted">
            <span className="font-medium text-de-success">
              <Check className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />
              {t("audit.security.resolved")}
            </span>
            {t("audit.security.resolvedDetail", {
              hasBy: alert.resolvedByName ? "yes" : "no",
              by: alert.resolvedByName ?? "",
              hasDate: alert.resolvedAt ? "yes" : "no",
              date: alert.resolvedAt ? format(new Date(alert.resolvedAt), "P", { locale: dateLocale }) : "",
              hasNotes: alert.resolutionNotes ? "yes" : "no",
              notes: alert.resolutionNotes ?? "",
            })}
          </p>
        )}
      </div>
      {!resolved && (
        <OrganizationPermissionGuard permission="audit.security_alerts.resolve">
          <Button variant="secondary" size="sm" className="self-start" onClick={onResolve}>
            {t("audit.security.resolve")}
          </Button>
        </OrganizationPermissionGuard>
      )}
    </li>
  );
}

function ComplianceReports({ orgId }: { orgId: string }) {
  const t = useTranslations();
  const [days, setDays] = useState("30");
  const mutation = useGenerateComplianceReportMutation({ organizationId: orgId });
  const run = (standard: "lgpd" | "iso27001" | "soc2") =>
    mutation.mutate({ standard, dateFrom: startOfDay(subDays(new Date(), Number(days) - 1)), dateTo: new Date() });

  return (
    <Panel>
      <PanelHeader
        size="sm"
        title={t("audit.security.reports.title")}
        description={t("audit.security.reports.description")}
      />
      <div className="flex flex-wrap items-center gap-2 px-5 py-4">
        <select
          aria-label={t("audit.security.reports.periodAria")}
          value={days}
          onChange={(e) => setDays(e.target.value)}
          className="de-select h-8 rounded-de-sm border border-de-border-strong bg-de-surface px-2.5 text-[13px] font-medium text-de-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring"
        >
          <option value="30">{t("audit.security.reports.days30")}</option>
          <option value="90">{t("audit.security.reports.days90")}</option>
          <option value="365">{t("audit.security.reports.days365")}</option>
        </select>
        {STANDARDS.map(([id, label]) => (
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
  const t = useTranslations();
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
      toast.success(t("audit.hooks.resolveDone"));
      setResolving(null);
    } catch {
      toast.error(t("audit.security.resolveError"), { description: t("audit.security.retry") });
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Panel className="grid grid-cols-3 divide-x divide-de-border">
        <Stat label={t("audit.security.stats.pending")} value={pending?.total} />
        <Stat label={t("audit.security.stats.high")} value={pendingHigh?.total} tone="danger" />
        <Stat label={t("audit.security.stats.resolved")} value={resolvedAll?.total} />
      </Panel>

      <Panel aria-label={t("audit.security.panelAria")}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-de-border px-4 py-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="m-0 font-de-display text-base leading-6 font-semibold">{t("audit.security.alertsTitle")}</h2>
            <p className="m-0 text-[13px] text-de-ink-muted">{t("audit.security.alertsDescription")}</p>
          </div>
          <div role="group" aria-label={t("audit.security.filterAria")} className="flex gap-1.5">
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
                {t(s.labelKey)}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <p role="alert" className="m-0 px-6 py-10 text-center text-de-danger">
            {t("audit.security.loadError")}
          </p>
        ) : isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <SkeletonLine className="h-14 w-full" />
            <SkeletonLine className="h-14 w-full" />
          </div>
        ) : alerts.length === 0 ? (
          <PanelEmpty
            icon={<ShieldCheck strokeWidth={1.75} />}
            title={
              status === "pending"
                ? t("audit.security.emptyPending")
                : status === "resolved"
                  ? t("audit.security.emptyResolved")
                  : t("audit.security.emptyAll")
            }
          >
            {status === "pending" ? t("audit.security.emptyHint") : undefined}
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
              {t("audit.security.page", { page, total: totalPages })}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>
                {t("audit.activity.previous")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages}>
                {t("audit.activity.next")}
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
