"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, InlineError } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass } from "./ui";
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

  const { data: documentsData, isLoading, isError, refetch, isRefetching } = useSearchDocumentsQuery({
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
      <DialogContent className={`${dialogClass} sm:max-w-[500px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>Vincular documento
          </DialogTitle>
          <DialogDescription>
            Selecione um documento para vincular a este cliente
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Buscar documento</Label>
            <Input
 className={inputClass}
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
            ) : search.length >= 3 && isError ? (
              <InlineError onRetry={refetch} retrying={isRefetching}>
                Não foi possível buscar os documentos.
              </InlineError>
            ) : search.length >= 3 && documents.length > 0 ? (
              documents.map((doc) => (
                <button
                  type="button"
                  key={doc.id}
                  aria-pressed={selectedDocumentId === doc.id}
                  className="block w-full rounded-de-md border border-de-border p-3 text-left hover:bg-de-surface-hover aria-pressed:border-de-brand aria-pressed:bg-de-brand-soft"
                  onClick={() => setSelectedDocumentId(doc.id)}
                >
                  <p className="font-medium">{doc.name}</p>
                  <p className="text-sm text-de-ink-muted">
                    {doc.latestVersion?.mimeType || "—"}
                  </p>
                </button>
              ))
            ) : (
              <p className="text-sm text-de-ink-muted text-center py-4">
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
            variant="secondary"
            onClick={handleClose}
            disabled={linkMutation.isPending}
          >
            Cancelar
          </Button>
          <Button
            variant="primary"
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

