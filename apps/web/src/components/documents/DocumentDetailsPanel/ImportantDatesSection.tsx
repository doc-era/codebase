"use client";

import { useState } from "react";
import {
  Calendar,
  Plus,
  Check,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Loader2,
} from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { CollapsibleCard } from "../../ui/CollapsibleCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useListDocumentDatesQuery } from "@/hooks/api/documents/dates/use-list-document-dates.query";
import { useCreateDocumentDateMutation } from "@/hooks/api/documents/dates/use-create-document-date.mutation";
import { useDeleteDocumentDateMutation } from "@/hooks/api/documents/dates/use-delete-document-date.mutation";
import { DateNotificationsManager, ResolveDateDialog } from "../dates";
import { DocumentDate } from "@/types/document";
import { parseDate, getDateUrgency, getDaysUntilDate } from "@/lib/baseUtils";
import { DocumentSectionProps } from "./types";

export function ImportantDatesSection({
  selectedNode,
  orgId,
}: DocumentSectionProps) {
  const [isAddingDate, setIsAddingDate] = useState(false);
  const [newDateLabel, setNewDateLabel] = useState("");
  const [newDateValue, setNewDateValue] = useState("");
  const [showResolvedDates, setShowResolvedDates] = useState(true);
  const [deleteDateConfirmation, setDeleteDateConfirmation] = useState<{
    dateId: string;
    dateLabel: string;
  } | null>(null);
  const [resolveDateDialog, setResolveDateDialog] = useState<{
    date: DocumentDate;
  } | null>(null);

  const { data: datesData, isLoading: isLoadingDates } =
    useListDocumentDatesQuery({
      organizationId: orgId,
      documentId: selectedNode.id,
      enabled: selectedNode.type === "document",
    });

  const createDateMutation = useCreateDocumentDateMutation({
    organizationId: orgId,
    documentId: selectedNode.id,
  });

  const deleteDateMutation = useDeleteDocumentDateMutation({
    organizationId: orgId,
    documentId: selectedNode.id,
  });

  const handleAddDate = async () => {
    if (!newDateLabel.trim() || !newDateValue) return;

    createDateMutation.mutate(
      {
        label: newDateLabel.trim(),
        date: newDateValue,
      },
      {
        onSuccess: () => {
          setNewDateLabel("");
          setNewDateValue("");
          setIsAddingDate(false);
        },
      }
    );
  };

  const handleCancelAddDate = () => {
    setNewDateLabel("");
    setNewDateValue("");
    setIsAddingDate(false);
  };

  const handleDeleteDateConfirm = () => {
    if (deleteDateConfirmation) {
      deleteDateMutation.mutate(
        { dateId: deleteDateConfirmation.dateId },
        {
          onSuccess: () => {
            setDeleteDateConfirmation(null);
          },
        }
      );
    }
  };

  return (
    <OrganizationPermissionGuard permission="dates.view">
      <CollapsibleCard
        id="important-dates"
        header={
          <div className="flex flex-row items-center justify-between w-full">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Datas Importantes
            </CardTitle>
            <OrganizationPermissionGuard permission="dates.create">
              {!isAddingDate && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsAddingDate(true);
                  }}
                  disabled={createDateMutation.isPending}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Adicionar Data
                </Button>
              )}
            </OrganizationPermissionGuard>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Filter toggle */}
          <div className="flex items-center space-x-2">
            <OrganizationPermissionGuard permission="dates.edit">
              <Checkbox
                id="show-resolved"
                checked={showResolvedDates}
                onCheckedChange={(checked) =>
                  setShowResolvedDates(checked as boolean)
                }
              />
            </OrganizationPermissionGuard>
            <Label
              htmlFor="show-resolved"
              className="text-sm font-normal text-muted-foreground cursor-pointer"
            >
              Mostrar datas resolvidas
            </Label>
          </div>
          {/* Loading state */}
          {isLoadingDates && (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          )}

          {/* List of existing dates */}
          {!isLoadingDates &&
            datesData?.dates &&
            datesData.dates.length > 0 && (
              <div className="space-y-3 mb-4">
                {datesData.dates
                  .filter((date) => showResolvedDates || !date.resolved)
                  .map((date) => {
                    const urgency = getDateUrgency(date.date, date.resolved);
                    const daysUntil = getDaysUntilDate(date.date);

                    // Badge config based on urgency
                    const getBadgeConfig = () => {
                      switch (urgency) {
                        case "resolved":
                          return {
                            variant: "secondary" as const,
                            icon: CheckCircle2,
                            text: "Resolvida",
                            className: "bg-green-100 text-green-800",
                          };
                        case "overdue":
                          return {
                            variant: "destructive" as const,
                            icon: AlertCircle,
                            text: `Vencida (${Math.abs(daysUntil)} ${Math.abs(daysUntil) === 1 ? "dia" : "dias"})`,
                            className: "",
                          };
                        case "urgent":
                          return {
                            variant: "destructive" as const,
                            icon: AlertCircle,
                            text: `Urgente (${daysUntil} ${daysUntil === 1 ? "dia" : "dias"})`,
                            className: "",
                          };
                        case "warning":
                          return {
                            variant: "secondary" as const,
                            icon: Clock,
                            text: `${daysUntil} ${daysUntil === 1 ? "dia" : "dias"}`,
                            className: "bg-yellow-100 text-yellow-800",
                          };
                        default:
                          return {
                            variant: "secondary" as const,
                            icon: Calendar,
                            text: `${daysUntil} ${daysUntil === 1 ? "dia" : "dias"}`,
                            className: "",
                          };
                      }
                    };

                    const badgeConfig = getBadgeConfig();
                    const BadgeIcon = badgeConfig.icon;

                    return (
                      <div
                        key={date.id}
                        className="flex justify-between items-start p-3 border rounded-md hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex-1 space-y-2">
                          <div className="flex items-start gap-2">
                            <div className="flex-1">
                              <p className="font-medium text-sm">
                                {date.label}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {format(
                                  parseDate(date.date),
                                  "dd 'de' MMMM 'de' yyyy",
                                  {
                                    locale: ptBR,
                                  }
                                )}
                              </p>
                            </div>
                            <Badge
                              variant={badgeConfig.variant}
                              className={badgeConfig.className}
                            >
                              <BadgeIcon className="h-3 w-3 mr-1" />
                              {badgeConfig.text}
                            </Badge>
                          </div>

                          {/* Resolution info tooltip */}
                          {date.resolved && date.resolvedBy && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <p className="text-xs text-muted-foreground cursor-help">
                                    Resolvida por {date.resolvedBy.firstName}{" "}
                                    {date.resolvedBy.lastName}
                                    {date.resolvedAt &&
                                      ` em ${format(new Date(date.resolvedAt), "dd/MM/yyyy")}`}
                                  </p>
                                </TooltipTrigger>
                                {date.resolutionNotes && (
                                  <TooltipContent>
                                    <p className="max-w-xs">
                                      {date.resolutionNotes}
                                    </p>
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            </TooltipProvider>
                          )}

                          {/* Notifications for non-resolved dates */}
                          {!date.resolved && (
                            <div className="mt-3 pt-3 border-t">
                              <DateNotificationsManager
                                organizationId={orgId}
                                documentId={selectedNode.id}
                                dateId={date.id}
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex gap-1 ml-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setResolveDateDialog({ date })}
                            disabled={deleteDateMutation.isPending}
                          >
                            {date.resolved ? (
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setDeleteDateConfirmation({
                                dateId: date.id,
                                dateLabel: date.label,
                              })
                            }
                            disabled={deleteDateMutation.isPending}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

          <OrganizationPermissionGuard permission="dates.create">
            {/* Add date form */}
            {isAddingDate && (
              <div className="space-y-3 p-3 border rounded-md bg-muted/30">
                <div className="space-y-2">
                  <Label htmlFor="new-date-label">Descrição</Label>
                  <Input
                    id="new-date-label"
                    value={newDateLabel}
                    onChange={(e) => setNewDateLabel(e.target.value)}
                    placeholder="Ex: Data de validade, Data de assinatura..."
                    disabled={createDateMutation.isPending}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-date-value">Data</Label>
                  <DatePicker
                    value={newDateValue}
                    onChange={setNewDateValue}
                    disabled={createDateMutation.isPending}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={handleAddDate}
                    disabled={
                      createDateMutation.isPending ||
                      !newDateLabel.trim() ||
                      !newDateValue
                    }
                  >
                    {createDateMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                        Adicionando...
                      </>
                    ) : (
                      <>
                        <Check className="h-4 w-4 mr-1" />
                        Adicionar
                      </>
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCancelAddDate}
                    disabled={createDateMutation.isPending}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </OrganizationPermissionGuard>

          {/* Empty state */}
          {!isLoadingDates && !datesData?.dates?.length && !isAddingDate && (
            <p className="text-sm text-muted-foreground">
              Nenhuma data importante cadastrada.
            </p>
          )}
        </div>
      </CollapsibleCard>

      {/* Resolve Date Dialog */}
      {resolveDateDialog && (
        <ResolveDateDialog
          open={!!resolveDateDialog}
          onOpenChange={(open) => !open && setResolveDateDialog(null)}
          date={resolveDateDialog.date}
          organizationId={orgId}
          documentId={selectedNode.id}
        />
      )}

      {/* Delete Date Confirmation Dialog */}
      <AlertDialog
        open={!!deleteDateConfirmation}
        onOpenChange={(open) => !open && setDeleteDateConfirmation(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir data?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a data &quot;
              {deleteDateConfirmation?.dateLabel}&quot;? Esta ação não pode ser
              desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteDateMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteDateConfirm}
              disabled={deleteDateMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteDateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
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
