"use client";

import { useState } from "react";
import { Check, Info, X } from "lucide-react";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge, InlineError, PanelSection, SkeletonLine } from "@/components/de";
import type { BadgeTone } from "@/components/de";
import { useSuggestedDatesQuery } from "@/hooks/api/documents/suggested-dates/use-suggested-dates.query";
import { useAcceptDateMutation } from "@/hooks/api/documents/suggested-dates/use-accept-date.mutation";
import { useRejectDateMutation } from "@/hooks/api/documents/suggested-dates/use-reject-date.mutation";
import { SuggestedDocumentDate, SuggestedDateStatus } from "@/types/suggested-date";
import { formatConfidenceScore, truncateContext, highlightDateInContext } from "@/lib/dateUtils";
import { cn } from "@/lib/utils";
import { AcceptDateDialog } from "./dialogs/AcceptDateDialog";
import { RejectDateDialog } from "./dialogs/RejectDateDialog";
import { HighlightedText } from "../search/HighlightedText";
import { iconButtonClass } from "../ui";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

interface SuggestedDatesCardProps {
  documentId: string;
  organizationId: string;
}

function confidenceTone(score: number): BadgeTone {
  if (score >= 0.8) return "success";
  if (score >= 0.5) return "warning";
  return "danger";
}

export function SuggestedDatesCard({ documentId, organizationId }: SuggestedDatesCardProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [selectedDate, setSelectedDate] = useState<SuggestedDocumentDate | null>(null);
  const [acceptDialogOpen, setAcceptDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);

  const { data: suggestedDates, isLoading, isError, refetch, isRefetching } = useSuggestedDatesQuery({
    organizationId,
    documentId,
    status: SuggestedDateStatus.PENDING,
  });

  const acceptMutation = useAcceptDateMutation();
  const rejectMutation = useRejectDateMutation();

  const handleAcceptClick = (date: SuggestedDocumentDate) => {
    setSelectedDate(date);
    setAcceptDialogOpen(true);
  };

  const handleRejectClick = (date: SuggestedDocumentDate) => {
    setSelectedDate(date);
    setRejectDialogOpen(true);
  };

  const handleAcceptConfirm = (customLabel?: string) => {
    if (!selectedDate) return;
    acceptMutation.mutate(
      { organizationId, suggestedDateId: selectedDate.id, customLabel },
      {
        onSuccess: () => {
          setAcceptDialogOpen(false);
          setSelectedDate(null);
        },
      }
    );
  };

  const handleRejectConfirm = (reason?: string) => {
    if (!selectedDate) return;
    rejectMutation.mutate(
      { organizationId, suggestedDateId: selectedDate.id, reason },
      {
        onSuccess: () => {
          setRejectDialogOpen(false);
          setSelectedDate(null);
        },
      }
    );
  };

  const hasDates = !!suggestedDates && suggestedDates.length > 0;

  return (
    <>
      <PanelSection
        title={t("documents.dates.suggested.title")}
        count={hasDates ? suggestedDates.length : undefined}
        collapsibleId="suggested-dates"
        action={
          hasDates && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={t("documents.dates.suggested.about")}
                    className="grid size-6 place-items-center rounded-de-xs text-de-ink-subtle hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
                  >
                    <Info className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-sm">
                    {t("documents.dates.suggested.aboutText")}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )
        }
      >
        {isLoading ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <SkeletonLine className="h-16 w-full" />
            <SkeletonLine className="h-16 w-full" />
          </div>
        ) : isError && !suggestedDates ? (
          <InlineError onRetry={refetch} retrying={isRefetching}>
            {t("documents.dates.suggested.loadError")}
          </InlineError>
        ) : !hasDates ? (
          <p className="m-0 text-[13px] text-de-ink-muted">{t("documents.dates.suggested.empty")}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {suggestedDates.map((date) => (
              <li key={date.id} className="flex items-start gap-2 rounded-de-md border border-de-border p-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-de-mono text-[13px] font-semibold text-de-ink tabular-nums">
                      {format(new Date(date.suggestedDate), "P", { locale: dateLocale })}
                    </span>
                    <Badge tone="info" dot={false}>
                      {date.labelSuggestion}
                    </Badge>
                    <Badge tone={confidenceTone(date.confidenceScore)}>
                      {formatConfidenceScore(date.confidenceScore)}
                    </Badge>
                  </div>

                  {date.contextText && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <p className="m-0 cursor-help text-xs leading-4 text-de-ink-muted">
                            <HighlightedText parts={highlightDateInContext(truncateContext(date.contextText, 60))} />
                          </p>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-sm">
                          <p className="text-sm">
                            <HighlightedText parts={highlightDateInContext(date.contextText)} />
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>

                {/* Icon-only actions; the label shows on hover/focus. */}
                <TooltipProvider delayDuration={200}>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <OrganizationPermissionGuard permission="dates.create">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label={t("documents.dates.suggested.acceptAria")}
                            className={cn(iconButtonClass, "text-de-success hover:bg-de-success-soft hover:text-de-success")}
                            onClick={() => handleAcceptClick(date)}
                          >
                            <Check strokeWidth={2} aria-hidden="true" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{t("documents.dates.suggested.acceptTooltip")}</TooltipContent>
                      </Tooltip>
                    </OrganizationPermissionGuard>
                    <OrganizationPermissionGuard permission="dates.edit">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            aria-label={t("documents.dates.suggested.rejectAria")}
                            className={cn(iconButtonClass, "hover:bg-de-danger-soft hover:text-de-danger")}
                            onClick={() => handleRejectClick(date)}
                          >
                            <X strokeWidth={2} aria-hidden="true" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{t("documents.dates.suggested.rejectTooltip")}</TooltipContent>
                      </Tooltip>
                    </OrganizationPermissionGuard>
                  </div>
                </TooltipProvider>
              </li>
            ))}
          </ul>
        )}
      </PanelSection>

      <AcceptDateDialog
        open={acceptDialogOpen}
        onOpenChange={setAcceptDialogOpen}
        suggestedDate={selectedDate}
        onConfirm={handleAcceptConfirm}
        isLoading={acceptMutation.isPending}
      />

      <RejectDateDialog
        open={rejectDialogOpen}
        onOpenChange={setRejectDialogOpen}
        suggestedDate={selectedDate}
        onConfirm={handleRejectConfirm}
        isLoading={rejectMutation.isPending}
      />
    </>
  );
}
