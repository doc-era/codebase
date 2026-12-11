"use client";

import { useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { CalendarCheck, CalendarDays, Check, List, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { getDocumentUrl, parseDate } from "@/lib/baseUtils";
import { Badge, Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import type { BadgeTone } from "@/components/de";
import { ImportantDatesCalendar } from "@/components/dashboard/ImportantDatesCalendar";
import { useImportantDatesQuery } from "@/hooks/api/dashboard/use-important-dates.query";
import { useResolveDocumentDateMutation } from "@/hooks/api/documents/dates/use-resolve-document-date.mutation";
import type { ImportantDate } from "@/types/dashboard";
import { describeDaysUntil, formatCount } from "./format";

const VISIBLE_ROWS = 5;

function toneFor(daysUntil: number): BadgeTone {
  if (daysUntil < 0) return "danger";
  if (daysUntil <= 7) return "warning";
  return "neutral";
}

function DeadlineRow({ orgId, item }: { orgId: string; item: ImportantDate }) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const queryClient = useQueryClient();
  const resolve = useResolveDocumentDateMutation({
    organizationId: orgId,
    documentId: item.documentId,
    dateId: item.id,
  });
  const date = parseDate(item.date);
  const dayOfMonth = format(date, "dd");

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-de-border px-6 py-3 hover:bg-de-surface-hover">
      <div
        aria-hidden="true"
        className="flex w-11 shrink-0 flex-col items-center rounded-de-md border border-de-border bg-de-surface py-1"
      >
        <span className="text-[10px] leading-[14px] font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
          {format(date, "MMM", { locale: dateLocale }).replace(".", "")}
        </span>
        <span className="font-de-mono text-lg leading-[22px] font-semibold text-de-ink">{dayOfMonth}</span>
      </div>
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <span className="font-medium text-de-ink">
          {item.label}
          <span className="sr-only">
            {`, ${t("org.home.dates.dayMonth", { day: format(date, "d", { locale: dateLocale }), month: format(date, "MMMM", { locale: dateLocale }) })}`}
          </span>
        </span>
        <span className="truncate text-[13px] leading-[18px] text-de-ink-muted">
          <Link
            href={getDocumentUrl(orgId, item.documentId, "document")}
            className="text-de-ink-muted underline-offset-2 hover:text-de-brand-ink hover:underline"
          >
            {item.documentName}
          </Link>
          {item.departments.length > 0 && ` · ${item.departments.join(", ")}`}
        </span>
      </div>
      <Badge tone={toneFor(item.daysUntil)}>{describeDaysUntil(t, item.daysUntil)}</Badge>
      <Button
        variant="ghost"
        size="sm"
        disabled={resolve.isPending}
        aria-label={t("org.home.deadlines.resolveAria", { label: item.label })}
        onClick={() =>
          resolve.mutate(
            { resolved: true },
            { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dashboard"] }) }
          )
        }
      >
        {resolve.isPending ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <Check strokeWidth={2} aria-hidden="true" />
        )}
        {t("org.home.deadlines.resolve")}
      </Button>
    </li>
  );
}

function Section({
  title,
  items,
  orgId,
  danger,
}: {
  title: string;
  items: ImportantDate[];
  orgId: string;
  danger?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  if (items.length === 0) return null;
  const shown = items.slice(0, VISIBLE_ROWS);
  return (
    <div>
      <h3
        className={cn(
          "m-0 border-t border-de-border bg-de-surface-sunken px-6 py-2.5 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase first:border-t-0",
          danger && "bg-de-danger-soft text-de-danger"
        )}
      >
        {t("org.home.deadlines.sectionHeading", { title, count: formatCount(items.length, locale) })}
        {items.length > shown.length && (
          <span className="font-normal tracking-normal normal-case"> {t("org.home.deadlines.showing", { count: shown.length })}</span>
        )}
      </h3>
      <ul className="m-0 list-none p-0">
        {shown.map((item) => (
          <DeadlineRow key={item.id} orgId={orgId} item={item} />
        ))}
      </ul>
    </div>
  );
}

export function DeadlinesPanel({
  orgId,
  overdue,
  overdueLoading,
  overdueError = false,
  onRetryOverdue,
  documentsWithoutDates,
}: {
  orgId: string;
  overdue?: ImportantDate[];
  overdueLoading: boolean;
  overdueError?: boolean;
  onRetryOverdue?: () => void;
  documentsWithoutDates?: number;
}) {
  const t = useTranslations();
  const [view, setView] = useState<"list" | "calendar">("list");
  const {
    data: upcomingData,
    isLoading: upcomingLoading,
    isError: upcomingFailed,
    refetch: refetchUpcoming,
    isRefetching: upcomingRefetching,
  } = useImportantDatesQuery({
    organizationId: orgId,
    type: "upcoming",
    limit: 100,
  });
  const upcoming = upcomingData?.dates ?? [];
  const loading = overdueLoading || upcomingLoading;
  const upcomingError = upcomingFailed && !upcomingData;
  const failed = !loading && (overdueError || upcomingError);
  const isEmpty = !loading && (overdue?.length ?? 0) === 0 && upcoming.length === 0;

  return (
    <Panel aria-labelledby="home-prazos" className="flex flex-[2_1_560px] flex-col">
      <PanelHeader
        titleId="home-prazos"
        title={t("org.home.deadlines.title")}
        description={t("org.home.deadlines.description")}
        actions={
          <div role="group" aria-label={t("org.home.deadlines.viewGroup")} className="inline-flex rounded-de-md border border-de-border bg-de-surface-sunken p-0.5">
            {(
              [
                { id: "list", label: t("org.home.deadlines.list"), icon: List },
                { id: "calendar", label: t("org.home.deadlines.calendar"), icon: CalendarDays },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => setView(id)}
                className="inline-flex items-center gap-1.5 rounded-de-sm px-3 py-[5px] text-[13px] leading-[18px] font-medium text-de-ink-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring aria-pressed:bg-de-surface aria-pressed:text-de-ink aria-pressed:shadow-de-sm"
              >
                <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        }
      />

      {view === "calendar" ? (
        <div className="p-4">
          <ImportantDatesCalendar orgId={orgId} />
        </div>
      ) : loading ? (
        <div className="flex flex-col gap-3 px-6 py-5" aria-busy="true" aria-label={t("org.home.deadlines.loading")}>
          {[0, 1, 2, 3].map((i) => (
            <SkeletonLine key={i} className="h-11 w-full" />
          ))}
        </div>
      ) : failed ? (
        <PanelError
          title={t("org.home.deadlines.loadError")}
          retrying={upcomingRefetching}
          onRetry={() => {
            if (overdueError) onRetryOverdue?.();
            if (upcomingError) refetchUpcoming();
          }}
        />
      ) : isEmpty ? (
        <PanelEmpty icon={<CalendarCheck strokeWidth={1.75} />} title={t("org.home.deadlines.emptyTitle")}>
          {t("org.home.deadlines.emptyBody")}
        </PanelEmpty>
      ) : (
        <>
          <Section title={t("org.home.deadlines.overdueSection")} items={overdue ?? []} orgId={orgId} danger />
          <Section title={t("org.home.deadlines.upcomingSection")} items={upcoming} orgId={orgId} />
        </>
      )}

      {view === "list" && !!documentsWithoutDates && (
        <p className="m-0 mt-auto border-t border-de-border px-6 py-3 text-[13px] leading-[18px] text-de-ink-muted">
          {t("org.home.deadlines.withoutDates", { count: documentsWithoutDates })}
        </p>
      )}
    </Panel>
  );
}
