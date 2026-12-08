"use client";

import { useState, useEffect } from "react";
import { Loader2, AlertTriangle, Folder, File } from "lucide-react";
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
import { useFolderStatsQuery } from "@/hooks/api/documents/use-folder-stats.query";
import { useDeleteFolderMutation } from "@/hooks/api/documents/use-delete-folder.mutation";
import { TreeNode } from "@/types/document";

interface DeleteFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  folder: TreeNode;
  onSuccess?: () => void;
}

export function DeleteFolderDialog({
  open,
  onOpenChange,
  organizationId,
  folder,
  onSuccess,
}: DeleteFolderDialogProps) {
  const [confirmationText, setConfirmationText] = useState("");

  const {
    data: stats,
    isLoading: isLoadingStats,
    isError: statsFailed,
    refetch: refetchStats,
    isRefetching: isRefetchingStats,
  } = useFolderStatsQuery({
    organizationId,
    folderId: folder.id,
    enabled: open,
  });

  const deleteMutation = useDeleteFolderMutation({
    organizationId,
    onSuccess: () => {
      handleClose();
      onSuccess?.();
    },
  });

  // Reset confirmation text when dialog opens
  useEffect(() => {
    if (open) {
      setConfirmationText("");
    }
  }, [open]);

  const isConfirmationValid = confirmationText === folder.name;

  const handleDelete = () => {
    if (isConfirmationValid) {
      deleteMutation.mutate({ folderId: folder.id });
    }
  };

  const handleClose = () => {
    if (!deleteMutation.isPending) {
      setConfirmationText("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Excluir pasta
          </DialogTitle>
          <DialogDescription>
            Esta ação não pode ser desfeita.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {deleteMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Erro ao deletar pasta. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          {/* Folder Info */}
          <div className="rounded-lg border p-4 bg-muted/50">
            <p className="font-medium mb-2">Pasta a ser excluída:</p>
            <p className="text-sm flex items-center gap-2">
              <Folder className="h-4 w-4 text-de-brand-ink" />
              {folder.name}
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
                  <li className="flex items-center gap-2">
                    <Folder className="h-4 w-4 text-de-brand-ink" />
                    <span>
                      <strong>{stats.foldersCount}</strong>{" "}
                      {stats.foldersCount === 1 ? "pasta" : "pastas"}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <File className="h-4 w-4 text-de-success" />
                    <span>
                      <strong>{stats.documentsCount}</strong>{" "}
                      {stats.documentsCount === 1 ? "documento" : "documentos"}
                    </span>
                  </li>
                </ul>
                <p className="mt-2 text-sm">
                  Todos os arquivos serão removidos do armazenamento.
                </p>
              </AlertDescription>
            </Alert>
          ) : statsFailed ? (
            <InlineError onRetry={refetchStats} retrying={isRefetchingStats}>
              Não foi possível contar o conteúdo da pasta. Todas as subpastas e
              documentos dentro dela serão excluídos.
            </InlineError>
          ) : null}

          {/* Confirmation Input */}
          <div className="space-y-2">
            <Label htmlFor="confirmation">
              Para confirmar, digite o nome da pasta:{" "}
              <span className="font-mono font-bold">{folder.name}</span>
            </Label>
            <Input
              id="confirmation"
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              placeholder={folder.name}
              disabled={deleteMutation.isPending || isLoadingStats}
              className={
                confirmationText && !isConfirmationValid
                  ? "border-destructive"
                  : ""
              }
            />
            {confirmationText && !isConfirmationValid && (
              <p className="text-sm text-destructive">
                O nome não corresponde. Digite exatamente: {folder.name}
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
              "Excluir permanentemente"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
