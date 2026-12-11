"use client";

import { format } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import type { Locale as DateFnsLocale } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Meter, Panel, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { useDashboardChartsQuery } from "@/hooks/api/dashboard/use-dashboard-charts.query";
import type { DashboardStats } from "@/types/dashboard";
import { formatCount } from "./format";

const CHART_HEIGHT = 140;

function monthLabel(month: string, pattern: string, locale: DateFnsLocale) {
  // API sends "YYYY-MM"
  const [year, m] = month.split("-").map(Number);
  return format(new Date(year, m - 1, 1), pattern, { locale }).replace(".", "");
}

function DocumentsPerMonth({
  data,
  loading,
  error,
}: {
  data?: { month: string; count: number }[];
  loading: boolean;
  error?: ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const dateLocale = useDateFnsLocale();
  const months = data ?? [];
  const monthYear = (month: string) =>
    t("org.home.dates.monthYear", {
      month: monthLabel(month, "MMMM", dateLocale),
      year: monthLabel(month, "yyyy", dateLocale),
    });
  const max = Math.max(1, ...months.map((m) => m.count));
  const last = months[months.length - 1];
  const prev = months[months.length - 2];
  const change = last && prev && prev.count > 0 ? Math.round(((last.count - prev.count) / prev.count) * 100) : null;

  return (
    <Panel aria-labelledby="home-mes" className="flex flex-[2_1_520px] flex-col">
      <PanelHeader
        size="sm"
        titleId="home-mes"
        title={t("org.home.insights.perMonthTitle")}
        description={months.length ? t("org.home.insights.lastMonths", { count: months.length }) : undefined}
        actions={
          last ? (
            <div className="text-right">
              <div className="font-de-display text-[22px] leading-7 font-semibold text-de-ink tabular-nums">
                {formatCount(last.count, locale)}
              </div>
              <div className="text-xs leading-4 text-de-ink-muted">
                {change !== null
                  ? t.rich("org.home.insights.inMonthChange", {
                      month: monthLabel(last.month, "MMMM", dateLocale),
                      previous: monthLabel(prev!.month, "MMMM", dateLocale),
                      change: `${change >= 0 ? "+" : ""}${change}%`,
                      delta: (chunks) => (
                        <span className={cn("font-medium", change >= 0 ? "text-de-success" : "text-de-danger")}>{chunks}</span>
                      ),
                    })
                  : t("org.home.insights.inMonth", { month: monthLabel(last.month, "MMMM", dateLocale) })}
              </div>
            </div>
          ) : undefined
        }
      />
      <div className="flex flex-1 flex-col gap-2 px-6 pt-5 pb-4">
        {loading ? (
          <SkeletonLine className="h-[150px] w-full" />
        ) : error ? (
          error
        ) : months.length === 0 ? (
          <p className="m-0 py-10 text-center text-[13px] text-de-ink-muted">{t("org.home.insights.emptyChart")}</p>
        ) : (
          <>
            <div
              role="img"
              aria-label={t("org.home.insights.chartAria", {
                items: months.map((m) => t("org.home.insights.chartItem", { month: monthYear(m.month), count: m.count })).join("; "),
              })}
              className="flex items-end gap-2 border-b border-de-border-strong"
              style={{
                height: CHART_HEIGHT + 10,
                backgroundImage:
                  "repeating-linear-gradient(to top, transparent 0, transparent 49px, var(--de-border) 49px, var(--de-border) 50px)",
              }}
            >
              {months.map((m, i) => (
                <div
                  key={m.month}
                  title={t("org.home.insights.chartBar", { month: monthYear(m.month), count: m.count })}
                  className={cn(
                    "min-w-0 flex-1 rounded-t-[3px]",
                    i === months.length - 1 ? "bg-de-brand" : "bg-de-brand-ink/70"
                  )}
                  style={{ height: Math.max(2, Math.round((m.count / max) * CHART_HEIGHT)) }}
                />
              ))}
            </div>
            <div aria-hidden="true" className="flex gap-2">
              {months.map((m) => (
                <span key={m.month} className="min-w-0 flex-1 text-center font-de-mono text-[11px] leading-4 text-de-ink-subtle">
                  {monthLabel(m.month, "MMM", dateLocale)}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </Panel>
  );
}

function ByDepartment({
  items,
  loading,
  error,
}: {
  items: { departmentName: string; count: number }[];
  loading: boolean;
  error?: ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const sorted = [...items].sort((a, b) => b.count - a.count).slice(0, 6);
  const max = Math.max(1, ...sorted.map((d) => d.count));
  return (
    <Panel aria-labelledby="home-dep" className="flex-[1_1_300px]">
      <PanelHeader size="sm" titleId="home-dep" title={t("org.home.insights.byDepartment")} />
      <div className="flex flex-col gap-3.5 px-6 pt-4 pb-5">
        {loading ? (
          [0, 1, 2].map((i) => <SkeletonLine key={i} className="h-7 w-full" />)
        ) : error ? (
          error
        ) : sorted.length === 0 ? (
          <p className="m-0 py-6 text-center text-[13px] text-de-ink-muted">{t("org.home.insights.noDepartments")}</p>
        ) : (
          sorted.map((d) => (
            <div key={d.departmentName} className="flex flex-col gap-1.5">
              <div className="flex justify-between gap-3 text-[13px] leading-[18px]">
                <span className="truncate text-de-ink">{d.departmentName}</span>
                <span className="font-de-mono text-xs text-de-ink-muted tabular-nums">{formatCount(d.count, locale)}</span>
              </div>
              <Meter
                value={(d.count / max) * 100}
                label={t("org.home.insights.departmentMeter", { name: d.departmentName, count: d.count })}
                barClassName="bg-de-brand-ink"
              />
            </div>
          ))
        )}
      </div>
    </Panel>
  );
}

function DatesResolved({
  resolved,
  pending,
  loading,
  error,
}: {
  resolved: number;
  pending: number;
  loading: boolean;
  error?: ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const total = resolved + pending;
  const pct = total > 0 ? Math.round((resolved / total) * 100) : 0;
  return (
    <Panel aria-labelledby="home-res" className="flex-[1_1_260px]">
      <PanelHeader size="sm" titleId="home-res" title={t("org.home.insights.resolvedTitle")} />
      <div className="flex flex-col gap-3.5 px-6 py-5">
        {loading ? (
          <SkeletonLine className="h-24 w-full" />
        ) : error ? (
          error
        ) : total === 0 ? (
          <p className="m-0 py-6 text-center text-[13px] text-de-ink-muted">{t("org.home.insights.noDeadlines")}</p>
        ) : (
          <>
            <div className="flex items-baseline gap-2">
              <span className="font-de-display text-4xl leading-[44px] font-semibold text-de-ink tabular-nums">{pct}%</span>
              <span className="text-de-ink-muted">{t("org.home.insights.resolvedPct")}</span>
            </div>
            <div aria-hidden="true" className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
              {resolved > 0 && <span className="bg-de-success" style={{ flex: resolved }} />}
              {pending > 0 && <span className="bg-de-warning" style={{ flex: pending }} />}
            </div>
            <dl className="m-0 flex flex-col gap-2 text-[13px]">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="size-2.5 rounded-[2px] bg-de-success" />
                <dt className="flex-1">{t("org.home.insights.resolved")}</dt>
                <dd className="m-0 font-de-mono tabular-nums">{formatCount(resolved, locale)}</dd>
              </div>
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="size-2.5 rounded-[2px] bg-de-warning" />
                <dt className="flex-1">{t("org.home.insights.pending")}</dt>
                <dd className="m-0 font-de-mono tabular-nums">{formatCount(pending, locale)}</dd>
              </div>
            </dl>
          </>
        )}
      </div>
    </Panel>
  );
}

export function InsightsRow({
  orgId,
  stats,
  statsLoading,
  statsError = false,
  onRetryStats,
}: {
  orgId: string;
  stats?: DashboardStats;
  statsLoading: boolean;
  statsError?: boolean;
  onRetryStats?: () => void;
}) {
  const { data: charts, isLoading, isError, refetch, isRefetching } = useDashboardChartsQuery({ organizationId: orgId });
  const chartsError =
    isError && !charts ? <PanelError className="py-6" onRetry={refetch} retrying={isRefetching} /> : undefined;
  return (
    <div className="flex flex-wrap items-stretch gap-6">
      <DocumentsPerMonth data={charts?.documentsPerMonth} loading={isLoading} error={chartsError} />
      <ByDepartment
        items={stats?.documentsByDepartment ?? []}
        loading={statsLoading}
        error={statsError ? <PanelError className="py-6" onRetry={onRetryStats} /> : undefined}
      />
      <DatesResolved
        resolved={charts?.datesResolvedVsPending.resolved ?? 0}
        pending={charts?.datesResolvedVsPending.pending ?? 0}
        loading={isLoading}
        error={chartsError}
      />
    </div>
  );
}
