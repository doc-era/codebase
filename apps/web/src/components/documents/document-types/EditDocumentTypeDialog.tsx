"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateDocumentTypeMutation } from "@/hooks/api/documents/document-types/use-update-document-type.mutation";
import { DocumentType } from "@/types/document";

interface EditDocumentTypeDialogProps {
  organizationId: string;
  documentType: DocumentType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditDocumentTypeDialog({
  organizationId,
  documentType,
  open,
  onOpenChange,
}: EditDocumentTypeDialogProps) {
  const [name, setName] = useState(documentType.name);

  const updateMutation = useUpdateDocumentTypeMutation({ organizationId });

  useEffect(() => {
    setName(documentType.name);
  }, [documentType.name, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || name.trim() === documentType.name) return;

    await updateMutation.mutateAsync({
      id: documentType.id,
      data: { name: name.trim() },
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Editar tipo de documento</DialogTitle>
            <DialogDescription>
              Atualize o nome do tipo de documento.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                placeholder="Ex: Contrato, Nota Fiscal, etc."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={
                updateMutation.isPending ||
                !name.trim() ||
                name.trim() === documentType.name
              }
            >
              {updateMutation.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
