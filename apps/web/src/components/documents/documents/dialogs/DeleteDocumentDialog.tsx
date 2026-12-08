"use client";

import { useState, useEffect, useMemo } from "react";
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
    return confirmationText?.trim() === "Deletar";
  }, [confirmationText]);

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
  const formatFileSize = (bytes: number): string => {
    const mb = bytes / (1024 * 1024);
    return mb.toFixed(2);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Excluir Documento
          </DialogTitle>
          <DialogDescription>
            Esta ação não pode ser desfeita.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {deleteMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Erro ao deletar documento. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          {/* Document Info */}
          <div className="rounded-lg border p-4 bg-muted/50">
            <p className="font-medium mb-2">Documento a ser excluído:</p>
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
                  Após a exclusão, os seguintes itens serão deletados
                  permanentemente:
                </p>
                <ul className="space-y-1 ml-4">
                  <li>
                    <strong>{stats.versionsCount}</strong>{" "}
                    {stats.versionsCount === 1 ? "versão" : "versões"}
                  </li>
                  <li>
                    <strong>{formatFileSize(stats.totalSizeBytes)} MB</strong>{" "}
                    de arquivos serão removidos
                  </li>
                </ul>
                <p className="mt-2 text-sm">
                  Todos os arquivos serão removidos do armazenamento.
                </p>
              </AlertDescription>
            </Alert>
          ) : statsFailed ? (
            <InlineError onRetry={refetchStats} retrying={isRefetchingStats}>
              Não foi possível carregar o que será excluído. Todas as versões
              e arquivos deste documento serão removidos.
            </InlineError>
          ) : null}

          {/* Confirmation Input */}
          <div className="space-y-2">
            <Label htmlFor="confirmation">
              Para confirmar, digite:{" "}
              <span className="font-mono font-bold">Deletar</span>
            </Label>
            <Input
              id="confirmation"
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              placeholder="Deletar"
              disabled={deleteMutation.isPending || isLoadingStats}
              className={
                confirmationText && !isConfirmationValid
                  ? "border-destructive"
                  : ""
              }
            />
            {confirmationText && !isConfirmationValid && (
              <p className="text-sm text-destructive">
                Digite exatamente: Deletar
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
            Cancelar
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
                Deletando...
              </>
            ) : (
              "Deletar Permanentemente"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
