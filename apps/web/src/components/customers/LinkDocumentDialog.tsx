"use client";

import { useState } from "react";
import { FileText, Loader2 } from "lucide-react";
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
import { useLinkDocumentMutation } from "@/hooks/api/customers/use-link-document.mutation";
import { useSearchDocumentsQuery } from "@/hooks/api/documents/use-search-documents.query";
import { Skeleton } from "@/components/ui/skeleton";

interface LinkDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
}

export function LinkDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  customerId,
}: LinkDocumentDialogProps) {
  const [search, setSearch] = useState("");
  const [selectedDocumentId, setSelectedDocumentId] = useState<string>("");

  const { data: documentsData, isLoading } = useSearchDocumentsQuery({
    organizationId,
    query: search,
    limit: 20,
    enabled: open && search.length >= 3,
  });

  const linkMutation = useLinkDocumentMutation({
    organizationId,
    customerId,
  });

  const documents = documentsData?.documents || [];

  const handleSubmit = () => {
    if (selectedDocumentId) {
      linkMutation.mutate(
        { documentId: selectedDocumentId },
        {
          onSuccess: () => {
            setSelectedDocumentId("");
            setSearch("");
            onOpenChange(false);
          },
        }
      );
    }
  };

  const handleClose = () => {
    if (!linkMutation.isPending) {
      setSelectedDocumentId("");
      setSearch("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Vincular Documento
          </DialogTitle>
          <DialogDescription>
            Selecione um documento para vincular a este cliente
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Buscar documento</Label>
            <Input
              placeholder="Digite o nome do documento..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="max-h-[300px] overflow-y-auto space-y-2">
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : search.length >= 3 && documents.length > 0 ? (
              documents.map((doc) => (
                <div
                  key={doc.id}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    selectedDocumentId === doc.id
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted"
                  }`}
                  onClick={() => setSelectedDocumentId(doc.id)}
                >
                  <p className="font-medium">{doc.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {doc.latestVersion?.mimeType || "—"}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                {search.length > 0 && search.length < 3
                  ? "Digite pelo menos 3 caracteres para buscar"
                  : search.length >= 3
                    ? "Nenhum documento encontrado"
                    : "Digite para buscar documentos"}
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={linkMutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!selectedDocumentId || linkMutation.isPending}
          >
            {linkMutation.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Vincular
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

