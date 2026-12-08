"use client";

import { useState } from "react";
import { Check, X, Sparkles, Info } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { CollapsibleCard } from "../../ui/CollapsibleCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineError } from "@/components/de";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSuggestedDatesQuery } from "@/hooks/api/documents/suggested-dates/use-suggested-dates.query";
import { useAcceptDateMutation } from "@/hooks/api/documents/suggested-dates/use-accept-date.mutation";
import { useRejectDateMutation } from "@/hooks/api/documents/suggested-dates/use-reject-date.mutation";
import {
  SuggestedDocumentDate,
  SuggestedDateStatus,
} from "@/types/suggested-date";
import { AcceptDateDialog } from "./dialogs/AcceptDateDialog";
import { RejectDateDialog } from "./dialogs/RejectDateDialog";
import { HighlightedText } from "../search/HighlightedText";
import {
  formatConfidenceScore,
  getConfidenceColor,
  truncateContext,
  highlightDateInContext,
} from "@/lib/dateUtils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface SuggestedDatesCardProps {
  documentId: string;
  organizationId: string;
}

export function SuggestedDatesCard({
  documentId,
  organizationId,
}: SuggestedDatesCardProps) {
  const [selectedDate, setSelectedDate] =
    useState<SuggestedDocumentDate | null>(null);
  const [acceptDialogOpen, setAcceptDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);

  // Queries and Mutations
  const { data: suggestedDates, isLoading, isError, refetch, isRefetching } = useSuggestedDatesQuery({
    organizationId,
    documentId,
    status: SuggestedDateStatus.PENDING,
  });

  const acceptMutation = useAcceptDateMutation();
  const rejectMutation = useRejectDateMutation();

  // Handlers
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
      {
        organizationId,
        suggestedDateId: selectedDate.id,
        customLabel,
      },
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
      {
        organizationId,
        suggestedDateId: selectedDate.id,
        reason,
      },
      {
        onSuccess: () => {
          setRejectDialogOpen(false);
          setSelectedDate(null);
        },
      }
    );
  };

  // Loading state
  if (isLoading) {
    return (
      <CollapsibleCard
        id="suggested-dates"
        header={
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4" />
            Datas Sugeridas
          </CardTitle>
        }
      >
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </CollapsibleCard>
    );
  }

  // Error state
  if (isError && !suggestedDates) {
    return (
      <CollapsibleCard
        id="suggested-dates"
        header={
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-de-warning" />
            Datas Sugeridas
          </CardTitle>
        }
      >
        <InlineError onRetry={refetch} retrying={isRefetching}>
          Não foi possível carregar as datas sugeridas.
        </InlineError>
      </CollapsibleCard>
    );
  }

  // Empty state
  if (!suggestedDates || suggestedDates.length === 0) {
    return (
      <CollapsibleCard
        id="suggested-dates"
        header={
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-de-warning" />
            Datas Sugeridas
          </CardTitle>
        }
      >
        <p className="text-sm text-muted-foreground text-center py-4">
          Nenhuma data sugerida pendente
        </p>
      </CollapsibleCard>
    );
  }

  return (
    <>
      <CollapsibleCard
        id="suggested-dates"
        header={
          <div className="flex items-center justify-between w-full">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-de-warning" />
              Datas Sugeridas
              <Badge variant="secondary" className="ml-2">
                {suggestedDates.length}
              </Badge>
            </CardTitle>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info
                    className="h-4 w-4 text-muted-foreground cursor-help"
                    onClick={(e) => e.stopPropagation()}
                  />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-sm">
                    Estas datas foram extraídas automaticamente do documento.
                    Revise e aceite ou rejeite cada uma.
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        }
      >
        <div className="space-y-3">
          {suggestedDates.map((date) => {
            const formattedDate = format(
              new Date(date.suggestedDate),
              "dd/MM/yyyy",
              { locale: ptBR }
            );
            const confidenceColors = getConfidenceColor(date.confidenceScore);

            return (
              <div
                key={date.id}
                className="border rounded-lg p-3 hover:bg-accent/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold">{formattedDate}</span>
                      <Badge variant="outline" className="text-xs">
                        {date.labelSuggestion}
                      </Badge>
                      <Badge className={`text-xs ${confidenceColors.badge}`}>
                        {formatConfidenceScore(date.confidenceScore)}
                      </Badge>
                    </div>

                    {date.contextText && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <p className="text-xs text-muted-foreground cursor-help">
                              <HighlightedText
                                parts={highlightDateInContext(
                                  truncateContext(date.contextText, 60)
                                )}
                              />
                            </p>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-sm">
                            <p className="text-sm">
                              <HighlightedText
                                parts={highlightDateInContext(date.contextText)}
                              />
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>

                  {/* Icon-only actions; the label shows on hover/focus. */}
                  <TooltipProvider delayDuration={200}>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Aceitar data sugerida"
                            className="size-8 text-de-success hover:text-de-success hover:bg-de-success-soft dark:hover:bg-de-success"
                            onClick={() => handleAcceptClick(date)}
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Aceitar</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label="Rejeitar data sugerida"
                            className="size-8 text-de-ink-muted hover:text-de-danger hover:bg-de-danger-soft dark:hover:bg-de-danger"
                            onClick={() => handleRejectClick(date)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Rejeitar</TooltipContent>
                      </Tooltip>
                    </div>
                  </TooltipProvider>
                </div>
              </div>
            );
          })}
        </div>
      </CollapsibleCard>

      {/* Dialogs */}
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
