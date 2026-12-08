"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, FileText, ExternalLink } from "lucide-react";
import { useImportantDatesQuery } from "@/hooks/api/dashboard/use-important-dates.query";
import { ImportantDate } from "@/types/dashboard";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { InlineError } from "@/components/de";

type UrgencyType = "overdue" | "urgent" | "soon" | "future";

interface GroupedDate {
  dates: ImportantDate[];
  urgency: UrgencyType;
}

type Props = {
  orgId: string;
};

export const ImportantDatesCalendar = ({ orgId }: Props) => {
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
    overdue: "Vencida",
    urgent: "Urgente (até 7 dias)",
    soon: "Próxima (até 30 dias)",
    future: "Futura",
  };

  if (isLoading) {
    return (
      <div className="grid gap-6 @[900px]:grid-cols-[minmax(350px,420px),1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Calendário</CardTitle>
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[400px] w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Datas Importantes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </CardContent>
        </Card>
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
    <Card className="@container">
      <CardHeader>
        <CardTitle className="text-xl @[600px]:text-2xl">Calendário</CardTitle>
        <div className="flex flex-wrap gap-2 @[500px]:gap-3 mt-3 text-xs">
          {Object.entries(urgencyLabels).map(([key, label]) => (
            <div key={key} className="flex items-center gap-1.5">
              <span
                className={cn(
                  "h-3 w-3 rounded-full",
                  urgencyColors[key as UrgencyType]
                )}
              />
              <span className="text-muted-foreground hidden @[400px]:inline">
                {label}
              </span>
              <span className="text-muted-foreground @[400px]:hidden">
                {key === "overdue"
                  ? "Vencida"
                  : key === "urgent"
                    ? "Urgente"
                    : key === "soon"
                      ? "Próxima"
                      : "Futura"}
              </span>
            </div>
          ))}
        </div>
        {isError && (
          <InlineError onRetry={refetch} retrying={isRefetching} className="mt-3">
            Não foi possível carregar as datas deste mês.
          </InlineError>
        )}
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 @[900px]:grid-cols-[300px_1fr] gap-4 @[900px]:gap-2">
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={setSelectedDate}
            month={currentMonth}
            onMonthChange={setCurrentMonth}
            showOutsideDays={false}
            className="rounded-lg border w-full"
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
                            📅{" "}
                            {format(day.date, "dd 'de' MMMM 'de' yyyy", {
                              locale: ptBR,
                            })}
                          </p>
                          <div className="space-y-2">
                            {dayData.dates.map((date) => (
                              <div
                                key={date.id}
                                className="flex items-start gap-2 text-xs border-t pt-2 first:border-t-0 first:pt-0"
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
                                  <p className="text-muted-foreground">
                                    {date.label}
                                  </p>
                                  {date.daysUntil < 0 ? (
                                    <p className="text-de-danger flex items-center gap-1 mt-1">
                                      <AlertCircle className="h-3 w-3" />
                                      Vencida há {Math.abs(date.daysUntil)}{" "}
                                      {Math.abs(date.daysUntil) === 1
                                        ? "dia"
                                        : "dias"}
                                    </p>
                                  ) : date.daysUntil === 0 ? (
                                    <p className="text-de-warning font-medium">
                                      Vence hoje
                                    </p>
                                  ) : (
                                    <p className="text-muted-foreground">
                                      Em {date.daysUntil}{" "}
                                      {date.daysUntil === 1 ? "dia" : "dias"}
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
            <div className="space-y-3 max-h-[550px] min-h-[400px] overflow-y-auto pr-2 @[900px]:pr-2">
              {selectedDayData.dates.map((date) => {
                const isOverdue = date.daysUntil < 0;
                const isToday = date.daysUntil === 0;

                return (
                  <Card
                    key={date.id}
                    className={cn(
                      "transition-colors",
                      isOverdue && "border-de-border bg-de-danger-soft/50",
                      isToday && "border-de-border bg-de-warning-soft/50",
                      "p-4"
                    )}
                  >
                    <CardContent className="pt-0 pb-3">
                      <div className="flex flex-col @[500px]:flex-row @[500px]:items-start @[500px]:justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/dashboard/${orgId}/documents?itemId=${date.documentId}&itemType=document`}
                            className="group flex items-center gap-1.5 hover:underline"
                          >
                            <CardTitle className="text-sm @[500px]:text-base font-semibold">
                              {date.documentName}
                            </CardTitle>
                            <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </Link>
                          <p className="text-xs text-muted-foreground mt-1">
                            {date.label}
                          </p>
                        </div>
                        {isOverdue ? (
                          <span
                            className={cn(
                              "flex items-center gap-1 text-xs font-medium px-2 rounded-full",
                              "bg-de-danger-soft text-de-danger"
                            )}
                          >
                            <AlertCircle className="h-3 w-3" />
                            Vencida
                          </span>
                        ) : isToday ? (
                          <span
                            className={cn(
                              "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full",
                              "bg-de-warning-soft text-de-warning"
                            )}
                          >
                            Hoje
                          </span>
                        ) : (
                          <span
                            className={cn(
                              "flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full",
                              "bg-de-brand-soft text-de-brand-ink"
                            )}
                          >
                            {date.daysUntil}{" "}
                            {date.daysUntil === 1 ? "dia" : "dias"}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col @[500px]:flex-row @[500px]:items-end gap-2 @[500px]:justify-between">
                        <div className="flex-1">
                          {isOverdue ? (
                            <p className="text-xs text-de-danger flex items-center gap-1.5">
                              <AlertCircle className="h-3.5 w-3.5" />
                              Vencida há {Math.abs(date.daysUntil)}{" "}
                              {Math.abs(date.daysUntil) === 1 ? "dia" : "dias"}
                            </p>
                          ) : isToday ? (
                            <p className="text-xs text-de-warning font-medium flex items-center gap-1.5">
                              <AlertCircle className="h-3.5 w-3.5" />
                              Esta data vence hoje
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              Faltam {date.daysUntil}{" "}
                              {date.daysUntil === 1 ? "dia" : "dias"} para esta
                              data
                            </p>
                          )}

                          {date.departments && date.departments.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {date.departments.map((dept, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center text-xs px-2 py-0.5 rounded-full bg-muted"
                                >
                                  {dept}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="w-full @[500px]:w-auto">
                          <Button
                            onClick={() => {
                              router.push(
                                `/dashboard/${orgId}/documents?itemId=${date.documentId}&itemType=document`
                              );
                            }}
                            className="w-full @[500px]:w-auto"
                          >
                            Ver documento
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : selectedDate ? (
            <div className="flex flex-col items-center justify-center min-h-[300px] @[900px]:min-h-[400px] text-center text-muted-foreground">
              <FileText className="h-12 w-12 mb-3 opacity-20" />
              <p>Nenhuma data importante neste dia</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[300px] @[900px]:min-h-[400px] text-center text-muted-foreground">
              <FileText className="h-12 w-12 mb-3 opacity-20" />
              <p>Selecione um dia no calendário</p>
              <p className="text-sm mt-1">para ver as datas importantes</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
