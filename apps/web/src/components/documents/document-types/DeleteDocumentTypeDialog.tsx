"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useDeleteDocumentTypeMutation } from "@/hooks/api/documents/document-types/use-delete-document-type.mutation";
import { DocumentType } from "@/types/document";
import { AlertTriangle } from "lucide-react";

interface DeleteDocumentTypeDialogProps {
  organizationId: string;
  documentType: DocumentType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DeleteDocumentTypeDialog({
  organizationId,
  documentType,
  open,
  onOpenChange,
}: DeleteDocumentTypeDialogProps) {
  const deleteMutation = useDeleteDocumentTypeMutation({ organizationId });

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(documentType.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Excluir Tipo de Documento
          </DialogTitle>
          <DialogDescription>
            Tem certeza que deseja excluir o tipo de documento &quot;
            <strong>{documentType.name}</strong>&quot;? Esta ação não pode ser
            desfeita e removerá este tipo de todos os documentos associados.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
