"use client";

import { useState } from "react";
import { CalendarDays, CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge, buttonClass, InlineError, PanelSection, SectionAction, SkeletonLine } from "@/components/de";
import type { BadgeTone } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useListDocumentDatesQuery } from "@/hooks/api/documents/dates/use-list-document-dates.query";
import { useDeleteDocumentDateMutation } from "@/hooks/api/documents/dates/use-delete-document-date.mutation";
import { DocumentDate } from "@/types/document";
import { parseDate, getDateUrgency, getDaysUntilDate } from "@/lib/baseUtils";
import { cn } from "@/lib/utils";
import { DateNotificationsManager, ResolveDateDialog, AddDateDialog } from "../dates";
import { dialogClass, dialogTitleClass, iconButtonClass } from "../ui";
import { DocumentSectionProps } from "./types";

function days(n: number) {
  return `${n} ${n === 1 ? "dia" : "dias"}`;
}

function urgencyBadge(date: DocumentDate): { tone: BadgeTone; text: string } {
  const urgency = getDateUrgency(date.date, date.resolved);
  const daysUntil = getDaysUntilDate(date.date);
  switch (urgency) {
    case "resolved":
      return { tone: "success", text: "Resolvida" };
    case "overdue":
      return { tone: "danger", text: `Vencida (${days(Math.abs(daysUntil))})` };
    case "urgent":
      return { tone: "danger", text: `Urgente (${days(daysUntil)})` };
    case "warning":
      return { tone: "warning", text: days(daysUntil) };
    default:
      return { tone: "neutral", text: days(daysUntil) };
  }
}

export function ImportantDatesSection({ selectedNode, orgId }: DocumentSectionProps) {
  const dateLocale = useDateFnsLocale();
  const [addDateDialogOpen, setAddDateDialogOpen] = useState(false);
  const [showResolvedDates, setShowResolvedDates] = useState(true);
  const [deleteDateConfirmation, setDeleteDateConfirmation] = useState<{
    dateId: string;
    dateLabel: string;
  } | null>(null);
  const [resolveDateDialog, setResolveDateDialog] = useState<{ date: DocumentDate } | null>(null);

  const {
    data: datesData,
    isLoading: isLoadingDates,
    isError: datesFailed,
    refetch: retryDates,
    isRefetching: isRetryingDates,
  } = useListDocumentDatesQuery({
    organizationId: orgId,
    documentId: selectedNode.id,
    enabled: selectedNode.type === "document",
  });

  const deleteDateMutation = useDeleteDocumentDateMutation({
    organizationId: orgId,
    documentId: selectedNode.id,
  });

  const handleDeleteDateConfirm = () => {
    if (deleteDateConfirmation) {
      deleteDateMutation.mutate(
        { dateId: deleteDateConfirmation.dateId },
        { onSuccess: () => setDeleteDateConfirmation(null) }
      );
    }
  };

  const dates = datesData?.dates ?? [];

  return (
    <OrganizationPermissionGuard permission="dates.view">
      <PanelSection
        title="Datas importantes"
        count={dates.length || undefined}
        collapsibleId="important-dates"
        action={
          <OrganizationPermissionGuard permission="dates.create">
            <SectionAction onClick={() => setAddDateDialogOpen(true)}>
              <Plus strokeWidth={2} aria-hidden="true" />
              Adicionar
            </SectionAction>
          </OrganizationPermissionGuard>
        }
      >
        <div className="flex items-center gap-2">
          <OrganizationPermissionGuard permission="dates.edit">
            <Checkbox
              id="show-resolved"
              checked={showResolvedDates}
              onCheckedChange={(checked) => setShowResolvedDates(checked as boolean)}
            />
          </OrganizationPermissionGuard>
          <label htmlFor="show-resolved" className="cursor-pointer text-[13px] text-de-ink-muted">
            Mostrar datas resolvidas
          </label>
        </div>

        {isLoadingDates && (
          <div className="flex flex-col gap-2" aria-busy="true">
            <SkeletonLine className="h-14 w-full" />
            <SkeletonLine className="h-14 w-full" />
          </div>
        )}

        {!isLoadingDates && dates.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {dates
              .filter((date) => showResolvedDates || !date.resolved)
              .map((date) => {
                const badge = urgencyBadge(date);
                const day = parseDate(date.date);
                return (
                  <li key={date.id} className="rounded-de-md border border-de-border p-3">
                    <div className="flex items-start gap-3">
                      <div
                        aria-hidden="true"
                        className="flex w-11 shrink-0 flex-col items-center rounded-de-md border border-de-border bg-de-surface py-1"
                      >
                        <span className="text-[10px] leading-[14px] font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
                          {format(day, "MMM", { locale: dateLocale }).replace(".", "")}
                        </span>
                        <span className="font-de-mono text-lg leading-[22px] font-semibold text-de-ink">
                          {format(day, "dd")}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <p className="m-0 font-medium break-words text-de-ink">{date.label}</p>
                        <p className="m-0 text-[13px] leading-[18px] text-de-ink-muted">
                          {format(day, "dd 'de' MMMM 'de' yyyy", { locale: dateLocale })}
                        </p>
                        <Badge tone={badge.tone} className="self-start">
                          {badge.text}
                        </Badge>
                      </div>
                      <div className="flex shrink-0 gap-0.5">
                        <button
                          type="button"
                          aria-label={date.resolved ? `Editar resolução de “${date.label}”` : `Resolver “${date.label}”`}
                          title={date.resolved ? "Resolução" : "Resolver"}
                          className={cn(iconButtonClass, date.resolved && "text-de-success hover:text-de-success")}
                          onClick={() => setResolveDateDialog({ date })}
                          disabled={deleteDateMutation.isPending}
                        >
                          <CheckCircle2 strokeWidth={1.75} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Excluir “${date.label}”`}
                          title="Excluir"
                          className={cn(iconButtonClass, "hover:bg-de-danger-soft hover:text-de-danger")}
                          onClick={() => setDeleteDateConfirmation({ dateId: date.id, dateLabel: date.label })}
                          disabled={deleteDateMutation.isPending}
                        >
                          <Trash2 strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    {date.resolved && date.resolvedBy && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <p className="m-0 mt-2 cursor-help text-xs leading-4 text-de-ink-subtle">
                              Resolvida por {date.resolvedBy.firstName} {date.resolvedBy.lastName}
                              {date.resolvedAt && ` em ${format(new Date(date.resolvedAt), "dd/MM/yyyy")}`}
                            </p>
                          </TooltipTrigger>
                          {date.resolutionNotes && (
                            <TooltipContent>
                              <p className="max-w-xs">{date.resolutionNotes}</p>
                            </TooltipContent>
                          )}
                        </Tooltip>
                      </TooltipProvider>
                    )}

                    {!date.resolved && (
                      <div className="mt-3 border-t border-de-border pt-3">
                        <DateNotificationsManager organizationId={orgId} documentId={selectedNode.id} dateId={date.id} />
                      </div>
                    )}
                  </li>
                );
              })}
          </ul>
        )}

        {!isLoadingDates && datesFailed && dates.length === 0 && (
          <InlineError onRetry={retryDates} retrying={isRetryingDates}>
            Não foi possível carregar as datas.
          </InlineError>
        )}

        {!isLoadingDates && !datesFailed && dates.length === 0 && (
          <p className="m-0 flex items-center gap-2 text-[13px] text-de-ink-muted">
            <CalendarDays className="size-4 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
            Nenhuma data importante cadastrada.
          </p>
        )}
      </PanelSection>

      <AddDateDialog
        open={addDateDialogOpen}
        onOpenChange={setAddDateDialogOpen}
        organizationId={orgId}
        documentId={selectedNode.id}
      />

      {resolveDateDialog && (
        <ResolveDateDialog
          open={!!resolveDateDialog}
          onOpenChange={(open) => !open && setResolveDateDialog(null)}
          date={resolveDateDialog.date}
          organizationId={orgId}
          documentId={selectedNode.id}
        />
      )}

      <AlertDialog open={!!deleteDateConfirmation} onOpenChange={(open) => !open && setDeleteDateConfirmation(null)}>
        <AlertDialogContent className={dialogClass}>
          <AlertDialogHeader>
            <AlertDialogTitle className={dialogTitleClass}>Excluir data?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a data &quot;{deleteDateConfirmation?.dateLabel}&quot;? Esta ação não pode
              ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteDateMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteDateConfirm}
              disabled={deleteDateMutation.isPending}
              className={buttonClass({ variant: "danger" })}
            >
              {deleteDateMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Excluindo...
                </>
              ) : (
                "Excluir"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </OrganizationPermissionGuard>
  );
}
