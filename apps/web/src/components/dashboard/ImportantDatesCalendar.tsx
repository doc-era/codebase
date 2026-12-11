"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { AlertCircle, FileText, ExternalLink } from "lucide-react";
import { useImportantDatesQuery } from "@/hooks/api/dashboard/use-important-dates.query";
import { ImportantDate } from "@/types/dashboard";
import { cn } from "@/lib/utils";
import { Badge, Button, InlineError, PanelEmpty, SkeletonLine } from "@/components/de";

type UrgencyType = "overdue" | "urgent" | "soon" | "future";

interface GroupedDate {
  dates: ImportantDate[];
  urgency: UrgencyType;
}

type Props = {
  orgId: string;
};

export const ImportantDatesCalendar = ({ orgId }: Props) => {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const router = useRouter();

  // Calculate date range for current month
  const startDate = format(startOfMonth(currentMonth), "yyyy-MM-dd");
  const endDate = format(endOfMonth(currentMonth), "yyyy-MM-dd");

  // Fetch dates for current month
  const { data, isLoading, isError, refetch, isRefetching } = useImportantDatesQuery({
    organizationId: orgId as string,
    startDate,
    endDate,
    limit: 100, // Get up to 100 dates in the month
  });

  // Group dates by day and calculate urgency
  const datesByDay = useMemo(() => {
    if (!data?.dates) return new Map<string, GroupedDate>();

    const grouped = new Map<string, GroupedDate>();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    data.dates.forEach((date) => {
      const dateKey = date.date; // YYYY-MM-DD format
      const dateObj = new Date(date.date);
      dateObj.setHours(0, 0, 0, 0);

      const diffMs = dateObj.getTime() - today.getTime();
      const daysUntil = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      let urgency: UrgencyType;
      if (daysUntil < 0) {
        urgency = "overdue";
      } else if (daysUntil <= 7) {
        urgency = "urgent";
      } else if (daysUntil <= 30) {
        urgency = "soon";
      } else {
        urgency = "future";
      }

      if (!grouped.has(dateKey)) {
        grouped.set(dateKey, {
          dates: [],
          urgency,
        });
      }

      const existing = grouped.get(dateKey)!;
      existing.dates.push(date);

      // Update urgency to the most urgent one
      const urgencyPriority: Record<UrgencyType, number> = {
        overdue: 0,
        urgent: 1,
        soon: 2,
        future: 3,
      };

      if (urgencyPriority[urgency] < urgencyPriority[existing.urgency]) {
        existing.urgency = urgency;
      }
    });

    return grouped;
  }, [data]);

  // Get urgency colors
  const urgencyColors: Record<UrgencyType, string> = {
    overdue: "bg-de-danger",
    urgent: "bg-de-warning",
    soon: "bg-de-brand",
    future: "bg-de-brand",
  };

  const urgencyLabels: Record<UrgencyType, string> = {
    overdue: t("org.home.calendar.legendOverdue"),
    urgent: t("org.home.calendar.legendUrgent"),
    soon: t("org.home.calendar.legendSoon"),
    future: t("org.home.calendar.legendFuture"),
  };

  const urgencyShortLabels: Record<UrgencyType, string> = {
    overdue: t("org.home.calendar.legendOverdue"),
    urgent: t("org.home.calendar.shortUrgent"),
    soon: t("org.home.calendar.shortSoon"),
    future: t("org.home.calendar.legendFuture"),
  };

  if (isLoading) {
    return (
      <div className="grid gap-4 @[900px]:grid-cols-[300px_1fr]" aria-busy="true" aria-label={t("org.home.calendar.loading")}>
        <SkeletonLine className="h-[320px] w-full" />
        <div className="flex flex-col gap-3">
          <SkeletonLine className="h-20 w-full" />
          <SkeletonLine className="h-20 w-full" />
        </div>
      </div>
    );
  }

  // Get selected day data
  const selectedDayKey = selectedDate
    ? format(selectedDate, "yyyy-MM-dd")
    : null;
  const selectedDayData = selectedDayKey
    ? datesByDay.get(selectedDayKey)
    : null;

  return (
    <div className="@container flex flex-col gap-4 font-de-sans text-sm text-de-ink">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2 text-xs @[500px]:gap-3">
          {Object.entries(urgencyLabels).map(([key, label]) => (
            <div key={key} className="flex items-center gap-1.5">
              <span
                className={cn(
                  "size-2 rounded-full",
                  urgencyColors[key as UrgencyType]
                )}
              />
              <span className="hidden text-de-ink-muted @[400px]:inline">
                {label}
              </span>
              <span className="text-de-ink-muted @[400px]:hidden">
                {urgencyShortLabels[key as UrgencyType]}
              </span>
            </div>
          ))}
        </div>
        {isError && (
          <InlineError onRetry={refetch} retrying={isRefetching}>
            {t("org.home.calendar.loadError")}
          </InlineError>
        )}
      </div>
      <div>
        <div className="grid grid-cols-1 gap-4 @[900px]:grid-cols-[300px_1fr]">
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={setSelectedDate}
            month={currentMonth}
            onMonthChange={setCurrentMonth}
            showOutsideDays={false}
            className="w-full rounded-de-md border border-de-border"
            components={{
              DayButton: ({ day, modifiers, ...props }) => {
                const dateKey = format(day.date, "yyyy-MM-dd");
                const dayData = datesByDay.get(dateKey);

                if (!dayData || modifiers.outside) {
                  return (
                    <CalendarDayButton
                      day={day}
                      modifiers={modifiers}
                      {...props}
                    />
                  );
                }

                return (
                  <TooltipProvider delayDuration={100}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <CalendarDayButton
                          day={day}
                          modifiers={modifiers}
                          {...props}
                          className={cn("relative", props.className)}
                        >
                          <span className="relative">
                            {day.date.getDate()}
                            <span
                              className={cn(
                                "absolute -top-1 -right-1 h-2 w-2 rounded-full",
                                urgencyColors[dayData.urgency]
                              )}
                            />
                          </span>
                        </CalendarDayButton>
                      </TooltipTrigger>
                      <TooltipContent
                        side="right"
                        className="max-w-xs"
                        sideOffset={8}
                      >
                        <div className="space-y-2">
                          <p className="font-semibold text-sm">
                            {t("org.home.dates.fullDate", {
                              day: format(day.date, "d", { locale: dateLocale }),
                              dayPadded: format(day.date, "dd", { locale: dateLocale }),
                              month: format(day.date, "MMMM", { locale: dateLocale }),
                              year: format(day.date, "yyyy", { locale: dateLocale }),
                            })}
                          </p>
                          <div className="space-y-2">
                            {dayData.dates.map((date) => (
                              <div
                                key={date.id}
                                className="flex items-start gap-2 border-t pt-2 text-xs first:border-t-0 first:pt-0"
                              >
                                <FileText className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <Link
                                    href={`/dashboard/${orgId}/documents/${date.documentId}`}
                                    className="font-medium truncate hover:underline flex items-center gap-1"
                                  >
                                    {date.documentName}
                                    <ExternalLink className="h-2.5 w-2.5 inline" />
                                  </Link>
                                  <p className="opacity-80">
                                    {date.label}
                                  </p>
                                  {date.daysUntil < 0 ? (
                                    <p className="text-de-danger flex items-center gap-1 mt-1">
                                      <AlertCircle className="h-3 w-3" />
                                      {t("org.home.calendar.overdueFor", { days: Math.abs(date.daysUntil) })}
                                    </p>
                                  ) : date.daysUntil === 0 ? (
                                    <p className="text-de-warning font-medium">
                                      {t("org.home.calendar.dueToday")}
                                    </p>
                                  ) : (
                                    <p className="opacity-80">
                                      {t("org.home.calendar.inDays", { days: date.daysUntil })}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                );
              },
            }}
          />

          {selectedDate && selectedDayData ? (
            <ul className="m-0 flex max-h-[550px] min-h-[320px] list-none flex-col gap-3 overflow-y-auto p-0 pr-1">
              {selectedDayData.dates.map((date) => {
                const isOverdue = date.daysUntil < 0;
                const isToday = date.daysUntil === 0;

                return (
                  <li
                    key={date.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-de-md border border-de-border p-4",
                      isOverdue ? "bg-de-danger-soft/50" : isToday ? "bg-de-warning-soft/50" : "bg-de-surface"
                    )}
                  >
                    <div className="flex flex-col gap-2 @[500px]:flex-row @[500px]:items-start @[500px]:justify-between">
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/dashboard/${orgId}/documents?itemId=${date.documentId}&itemType=document`}
                          className="group flex items-center gap-1.5 font-medium text-de-ink hover:underline"
                        >
                          <span className="break-words">{date.documentName}</span>
                          <ExternalLink className="size-3 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                        </Link>
                        <p className="m-0 mt-0.5 text-xs leading-4 text-de-ink-muted">{date.label}</p>
                      </div>
                      {isOverdue ? (
                        <Badge tone="danger">{t("org.home.calendar.legendOverdue")}</Badge>
                      ) : isToday ? (
                        <Badge tone="warning">{t("org.home.calendar.badgeToday")}</Badge>
                      ) : (
                        <Badge tone="info">
                          {t("org.home.calendar.badgeDays", { days: date.daysUntil })}
                        </Badge>
                      )}
                    </div>

                    <div className="flex flex-col gap-2 @[500px]:flex-row @[500px]:items-end @[500px]:justify-between">
                      <div className="flex-1">
                        {isOverdue ? (
                          <p className="m-0 flex items-center gap-1.5 text-xs text-de-danger">
                            <AlertCircle className="size-3.5" aria-hidden="true" />
                            {t("org.home.calendar.overdueFor", { days: Math.abs(date.daysUntil) })}
                          </p>
                        ) : isToday ? (
                          <p className="m-0 flex items-center gap-1.5 text-xs font-medium text-de-warning">
                            <AlertCircle className="size-3.5" aria-hidden="true" />
                            {t("org.home.calendar.dueTodayLong")}
                          </p>
                        ) : (
                          <p className="m-0 text-xs text-de-ink-muted">
                            {t("org.home.calendar.remaining", { days: date.daysUntil })}
                          </p>
                        )}

                        {date.departments && date.departments.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {date.departments.map((dept, idx) => (
                              <Badge key={idx} dot={false}>
                                {dept}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      <Button
                        size="sm"
                        onClick={() => {
                          router.push(
                            `/dashboard/${orgId}/documents?itemId=${date.documentId}&itemType=document`
                          );
                        }}
                        className="w-full @[500px]:w-auto"
                      >
                        {t("org.home.calendar.viewDocument")}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : selectedDate ? (
            <div className="flex min-h-[300px] items-center justify-center @[900px]:min-h-[320px]">
              <PanelEmpty icon={<FileText strokeWidth={1.75} />} title={t("org.home.calendar.noDatesDay")} />
            </div>
          ) : (
            <div className="flex min-h-[300px] items-center justify-center @[900px]:min-h-[320px]">
              <PanelEmpty icon={<FileText strokeWidth={1.75} />} title={t("org.home.calendar.selectDay")}>
                {t("org.home.calendar.selectDayHint")}
              </PanelEmpty>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
