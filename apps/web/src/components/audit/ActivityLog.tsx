"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { endOfDay, format, isToday, isYesterday, startOfDay, subDays } from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { ChevronRight, Download, ScrollText } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useAuditLogsQuery, useExportAuditLogsMutation } from "@/hooks/api/audit";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import type { AuditAction, AuditLog, AuditLogFilters, ResourceType } from "@/types/audit";
import { AuditLogDetailsDialog } from "./AuditLogDetailsDialog";
import type { Translate } from "@/i18n/translate";
import {
  ACTIONS,
  RESOURCE_TYPES,
  actionLabel,
  actorName,
  actorTag,
  dayOfMonth,
  describeAction,
  displayIp,
  initialsOf,
  placeOf,
  resourceLabel,
  severityBadge,
} from "./labels";

const PAGE_SIZE = 25;

type Period = "7" | "30" | "90" | "all" | "custom";
const PERIODS: { id: Period; labelKey: MessageKey }[] = [
  { id: "7", labelKey: "audit.activity.periods.last7" },
  { id: "30", labelKey: "audit.activity.periods.last30" },
  { id: "90", labelKey: "audit.activity.periods.last90" },
  { id: "all", labelKey: "audit.activity.periods.all" },
  { id: "custom", labelKey: "audit.activity.periods.custom" },
];

const selectClass =
  "de-select h-8 w-[calc(50%-4px)] min-w-0 rounded-de-sm sm:w-auto border border-de-border-strong bg-de-surface px-2.5 text-[13px] font-medium text-de-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring";
const dateInputClass =
  "h-8 rounded-de-sm border border-de-border-strong bg-de-surface px-2 font-de-mono text-xs text-de-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring";

function dayLabel(date: Date, locale: DateFnsLocale, t: Translate) {
  if (isToday(date)) return t("audit.activity.today");
  if (isYesterday(date)) return t("audit.activity.yesterday");
  return t("audit.activity.dayLabel", {
    weekday: format(date, "EEEE", { locale }),
    day: dayOfMonth(date, locale),
    month: format(date, "MMMM", { locale }),
  });
}

function parseDateInput(value: string) {
  if (!value) return undefined;
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function LogRow({ log, onOpen }: { log: AuditLog; onOpen: () => void }) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const who = actorName(t, log);
  const tag = actorTag(t, log);
  const place = placeOf(log.geolocation);
  const severity = severityBadge(t, log.severity);
  const time = format(new Date(log.createdAt), "p", { locale: dateLocale });
  return (
    <li className="border-t border-de-border first:border-t-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-de-focus-ring"
      >
        <span className="min-w-11 shrink-0 font-de-mono text-xs text-de-ink-muted tabular-nums">
          {time}
        </span>
        <span
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-full bg-de-brand-soft text-[11px] font-semibold text-de-brand-ink"
        >
          {log.isSystemAction ? "⚙" : initialsOf(who)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 sm:line-clamp-none sm:block sm:truncate">
            <span className="font-medium">{who}</span>
            {tag && (
              <span className="ml-1.5 rounded-de-xs bg-de-surface-sunken px-1.5 py-px text-[11px] font-medium text-de-ink-muted">
                {tag}
              </span>
            )}{" "}
            <span className="text-de-ink-muted">{describeAction(t, log)}</span>
          </span>
          {(log.ipAddress || place) && (
            <span className="block truncate text-xs leading-4 text-de-ink-subtle">
              {[place, displayIp(log.ipAddress)].filter(Boolean).join(" · ")}
            </span>
          )}
        </span>
        {log.severity !== "info" && <Badge tone={severity.tone}>{severity.label}</Badge>}
        <ChevronRight className="size-4 shrink-0 text-de-ink-subtle" aria-hidden="true" />
      </button>
    </li>
  );
}

export function ActivityLog({ orgId }: { orgId: string }) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState<Period>("30");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [memberId, setMemberId] = useState("");
  const [action, setAction] = useState<AuditAction | "">("");
  const [resourceType, setResourceType] = useState<ResourceType | "">("");
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);

  // Presets start at midnight, so the key stays stable through the day.
  const filters: AuditLogFilters = useMemo(() => {
    const now = new Date();
    const range =
      period === "custom"
        ? {
            dateFrom: parseDateInput(customFrom),
            dateTo: customTo ? endOfDay(parseDateInput(customTo)!) : undefined,
          }
        : period === "all"
          ? {}
          : { dateFrom: startOfDay(subDays(now, Number(period) - 1)) };
    return {
      ...range,
      memberId: memberId || undefined,
      action: action || undefined,
      resourceType: resourceType || undefined,
    };
  }, [period, customFrom, customTo, memberId, action, resourceType]);

  const { data, isLoading, error } = useAuditLogsQuery({
    organizationId: orgId,
    ...filters,
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const { data: members } = useMembersQuery({ orgId, limit: 100, sortBy: "joinedAt", sortOrder: "ASC" });
  const exportMutation = useExportAuditLogsMutation({ organizationId: orgId });

  const logs = useMemo(() => data?.logs ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = memberId !== "" || action !== "" || resourceType !== "" || period !== "30";

  const groups = useMemo(() => {
    const out: { key: string; label: string; logs: AuditLog[] }[] = [];
    for (const log of logs) {
      const date = new Date(log.createdAt);
      const key = format(date, "yyyy-MM-dd");
      const last = out[out.length - 1];
      if (last?.key === key) last.logs.push(log);
      else out.push({ key, label: dayLabel(date, dateLocale, t), logs: [log] });
    }
    return out;
  }, [logs, dateLocale, t]);

  const update = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  const clear = () => {
    setPeriod("30");
    setCustomFrom("");
    setCustomTo("");
    setMemberId("");
    setAction("");
    setResourceType("");
    setPage(1);
  };

  const handleExport = async (fmt: "csv" | "json") => {
    try {
      const result = await exportMutation.mutateAsync({ filters, format: fmt });
      const blob = new Blob([fmt === "json" ? JSON.stringify(result.data, null, 2) : result.data], {
        type: fmt === "json" ? "application/json" : "text/csv",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${t("audit.activity.export.fileName", { timestamp: format(new Date(), "yyyy-MM-dd-HHmm") })}.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(t("audit.activity.export.success"), {
        description: t("audit.activity.export.successDescription", { format: fmt.toUpperCase() }),
      });
    } catch (err) {
      toast.error(t("audit.activity.export.error"), {
        description: err instanceof Error ? err.message : t("audit.activity.export.errorFallback"),
      });
    }
  };

  return (
    <Panel aria-label={t("audit.activity.panelAria")}>
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
        <select
          aria-label={t("audit.activity.filters.period")}
          className={selectClass}
          value={period}
          onChange={(e) => update(setPeriod)(e.target.value as Period)}
        >
          {PERIODS.map((p) => (
            <option key={p.id} value={p.id}>
              {t(p.labelKey)}
            </option>
          ))}
        </select>
        {period === "custom" && (
          <span className="flex items-center gap-1.5">
            <input
              type="date"
              aria-label={t("audit.activity.filters.from")}
              className={dateInputClass}
              value={customFrom}
              max={customTo || undefined}
              onChange={(e) => update(setCustomFrom)(e.target.value)}
            />
            <span className="text-xs text-de-ink-subtle">{t("audit.activity.filters.until")}</span>
            <input
              type="date"
              aria-label={t("audit.activity.filters.to")}
              className={dateInputClass}
              value={customTo}
              min={customFrom || undefined}
              onChange={(e) => update(setCustomTo)(e.target.value)}
            />
          </span>
        )}
        <select aria-label={t("audit.activity.filters.person")} className={selectClass} value={memberId} onChange={(e) => update(setMemberId)(e.target.value)}>
          <option value="">{t("audit.activity.filters.allPeople")}</option>
          {members?.data.map((m) => (
            <option key={m.id} value={m.id}>
              {m.user.firstName} {m.user.lastName}
            </option>
          ))}
        </select>
        <select
          aria-label={t("audit.activity.filters.action")}
          className={selectClass}
          value={action}
          onChange={(e) => update(setAction)(e.target.value as AuditAction | "")}
        >
          <option value="">{t("audit.activity.filters.allActions")}</option>
          {ACTIONS.map((value) => (
            <option key={value} value={value}>
              {actionLabel(t, value)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("audit.activity.filters.itemType")}
          className={selectClass}
          value={resourceType}
          onChange={(e) => update(setResourceType)(e.target.value as ResourceType | "")}
        >
          <option value="">{t("audit.activity.filters.allItems")}</option>
          {RESOURCE_TYPES.map((value) => (
            <option key={value} value={value}>
              {resourceLabel(t, value)}
            </option>
          ))}
        </select>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={clear}>
            {t("audit.activity.filters.clear")}
          </Button>
        )}

        <div className="ml-auto flex items-center gap-3">
          {!isLoading && !error && (
            <span className="font-de-mono text-xs text-de-ink-muted">
              {t("audit.activity.count", { count: total })}
            </span>
          )}
          <OrganizationPermissionGuard permission="audit.export">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="sm" disabled={exportMutation.isPending || total === 0}>
                  <Download strokeWidth={1.75} aria-hidden="true" />
                  {t("audit.activity.export.button")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 font-de-sans">
                <DropdownMenuItem onClick={() => handleExport("csv")}>{t("audit.activity.export.csv")}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("json")}>{t("audit.activity.export.json")}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </OrganizationPermissionGuard>
        </div>
      </div>

      {/* Body */}
      {error ? (
        <p role="alert" className="m-0 px-6 py-10 text-center text-de-danger">
          {t("audit.activity.loadError")}
        </p>
      ) : isLoading ? (
        <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label={t("audit.activity.loadingAria")}>
          {[0, 1, 2, 3, 4].map((i) => (
            <SkeletonLine key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <PanelEmpty icon={<ScrollText strokeWidth={1.75} />} title={t("audit.activity.emptyTitle")}>
          {hasFilters ? t("audit.activity.emptyFiltered") : t("audit.activity.emptyDefault")}
        </PanelEmpty>
      ) : (
        <div>
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <h3 className="sticky top-0 m-0 border-b border-de-border bg-de-surface-sunken px-4 py-2 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
                {group.label}
              </h3>
              <ul className="m-0 list-none p-0">
                {group.logs.map((log) => (
                  <LogRow key={log.id} log={log} onOpen={() => setSelectedLogId(log.id)} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 border-t border-de-border px-4 py-3">
          <span className="text-xs text-de-ink-muted tabular-nums">
            {t("audit.activity.range", { from: (page - 1) * PAGE_SIZE + 1, to: Math.min(page * PAGE_SIZE, total), total })}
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

      <AuditLogDetailsDialog
        organizationId={orgId}
        logId={selectedLogId}
        open={!!selectedLogId}
        onOpenChange={(open) => !open && setSelectedLogId(null)}
      />
    </Panel>
  );
}
