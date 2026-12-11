"use client";

import { useState, useEffect, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, AlertTriangle, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InlineError } from "@/components/de";
import { useDocumentStatsQuery } from "@/hooks/api/documents/use-document-stats.query";
import { useDeleteDocumentMutation } from "@/hooks/api/documents/use-delete-document.mutation";

interface Document {
  id: string;
  name: string;
}

interface DeleteDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  document: Document;
  onSuccess?: () => void;
}

export function DeleteDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  document,
  onSuccess,
}: DeleteDocumentDialogProps) {
  const t = useTranslations();
  const locale = useLocale();
  const confirmWord = t("documents.dialogs.delete.confirmWord");
  const [confirmationText, setConfirmationText] = useState("");

  const {
    data: stats,
    isLoading: isLoadingStats,
    isError: statsFailed,
    refetch: refetchStats,
    isRefetching: isRefetchingStats,
  } = useDocumentStatsQuery({
    organizationId,
    documentId: document.id,
    enabled: open,
  });

  const deleteMutation = useDeleteDocumentMutation({
    organizationId,
  });

  // Reset confirmation text when dialog opens
  useEffect(() => {
    if (open) {
      setConfirmationText("");
    }
  }, [open]);

  const isConfirmationValid = useMemo(() => {
    return confirmationText?.trim() === confirmWord;
  }, [confirmationText, confirmWord]);

  const handleDelete = () => {
    if (isConfirmationValid) {
      deleteMutation.mutate(
        { documentId: document.id },
        {
          onSuccess: () => {
            handleClose();
            onSuccess?.();
          },
        }
      );
    }
  };

  const handleClose = () => {
    if (!deleteMutation.isPending) {
      setConfirmationText("");
      onOpenChange(false);
    }
  };

  // Convert bytes to MB
  const formatFileSize = (bytes: number): string =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(bytes / (1024 * 1024));

  const versionsText = stats
    ? t.rich("documents.dialogs.delete.versions", {
        count: stats.versionsCount,
        b: (chunks) => <strong>{chunks}</strong>,
      })
    : null;
  const sizeText = stats
    ? t.rich("documents.dialogs.delete.size", {
        size: formatFileSize(stats.totalSizeBytes),
        b: (chunks) => <strong>{chunks}</strong>,
      })
    : null;
  const confirmLabel = t.rich("documents.dialogs.delete.confirmLabel", {
    word: confirmWord,
    code: (chunks) => <span className="font-mono font-bold">{chunks}</span>,
  });

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            {t("documents.dialogs.delete.title")}
          </DialogTitle>
          <DialogDescription>
            {t("documents.dialogs.delete.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {deleteMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("documents.dialogs.delete.error")}
              </AlertDescription>
            </Alert>
          )}

          {/* Document Info */}
          <div className="rounded-lg border p-4 bg-muted/50">
            <p className="font-medium mb-2">{t("documents.dialogs.delete.toDelete")}</p>
            <p className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4 text-de-success" />
              {document.name}
            </p>
          </div>

          {/* Stats */}
          {isLoadingStats ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : stats ? (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <p className="font-semibold mb-2">
                  {t("documents.dialogs.delete.afterDelete")}
                </p>
                <ul className="space-y-1 ml-4">
                  <li>
                    {versionsText}
                  </li>
                  <li>
                    {sizeText}
                  </li>
                </ul>
                <p className="mt-2 text-sm">
                  {t("documents.dialogs.delete.storageNote")}
                </p>
              </AlertDescription>
            </Alert>
          ) : statsFailed ? (
            <InlineError onRetry={refetchStats} retrying={isRefetchingStats}>
              {t("documents.dialogs.delete.statsError")}
            </InlineError>
          ) : null}

          {/* Confirmation Input */}
          <div className="space-y-2">
            <Label htmlFor="confirmation">
              {confirmLabel}
            </Label>
            <Input
              id="confirmation"
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              placeholder={confirmWord}
              disabled={deleteMutation.isPending || isLoadingStats}
              className={
                confirmationText && !isConfirmationValid
                  ? "border-destructive"
                  : ""
              }
            />
            {confirmationText && !isConfirmationValid && (
              <p className="text-sm text-destructive">
                {t("documents.dialogs.delete.confirmMismatch", { word: confirmWord })}
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={deleteMutation.isPending}
          >
            {t("documents.dialogs.cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={
              !isConfirmationValid || deleteMutation.isPending || isLoadingStats
            }
          >
            {deleteMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("documents.dialogs.delete.deleting")}
              </>
            ) : (
              t("documents.dialogs.delete.submit")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
