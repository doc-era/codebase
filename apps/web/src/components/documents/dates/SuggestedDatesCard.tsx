"use client";

import { useState } from "react";
import { Calendar, Check, X, Sparkles, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  const { data: suggestedDates, isLoading } = useSuggestedDatesQuery({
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
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Calendar className="h-5 w-5" />
              Datas Sugeridas
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // Empty state
  if (!suggestedDates || suggestedDates.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="h-5 w-5" />
            Datas Sugeridas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhuma data sugerida pendente
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="border-blue-200 dark:border-blue-800">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="h-5 w-5 text-blue-500" />
              Datas Sugeridas
              <Badge variant="secondary" className="ml-2">
                {suggestedDates.length}
              </Badge>
            </CardTitle>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info className="h-4 w-4 text-muted-foreground cursor-help" />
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
        </CardHeader>
        <CardContent>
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
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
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
                                  parts={highlightDateInContext(
                                    date.contextText
                                  )}
                                />
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-950"
                        onClick={() => handleAcceptClick(date)}
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Aceitar
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
                        onClick={() => handleRejectClick(date)}
                      >
                        <X className="h-4 w-4 mr-1" />
                        Rejeitar
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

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
