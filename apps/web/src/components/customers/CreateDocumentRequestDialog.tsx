"use client";

import { useEffect, useMemo, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { useCreateDocumentRequest } from "@/hooks/api/customers/use-customer-document-request.mutations";
import type { TreeNode } from "@/types/document";
import { FolderPicker } from "./FolderPicker";
import { dialogClass, dialogTitleClass, inputClass } from "./ui";

export type DocumentRequestPrefill = {
  customerServiceFlowStepId: string;
  serviceFlowStepDocumentId: string;
  documentName: string;
};

interface CreateDocumentRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
  /** The client's folder: destinations are limited to it and what is inside it. */
  customerFolderId: string | null | undefined;
  /** Set when opened from a missing document of a service step. */
  prefill?: DocumentRequestPrefill | null;
}

function findNode(nodes: TreeNode[], id: string): TreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNode(node.children ?? [], id);
    if (found) return found;
  }
  return null;
}

/** Today in Brazil as YYYY-MM-DD, the earliest allowed due date. */
const todayInBrazil = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export function CreateDocumentRequestDialog({
  open,
  onOpenChange,
  organizationId,
  customerId,
  customerFolderId,
  prefill,
}: CreateDocumentRequestDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [folderId, setFolderId] = useState<string | undefined>();
  const createMutation = useCreateDocumentRequest(organizationId, customerId);

  const {
    data: folderTree,
    isError: foldersFailed,
    refetch: retryFolders,
    isRefetching: isRetryingFolders,
  } = useFolderTreeQuery({ organizationId, enabled: open && !!customerFolderId });

  const customerRoot = useMemo(
    () => (folderTree && customerFolderId ? findNode(folderTree, customerFolderId) : null),
    [folderTree, customerFolderId]
  );

  useEffect(() => {
    if (open) {
      setTitle(prefill?.documentName ?? "");
    } else {
      setTitle("");
      setDescription("");
      setDueDate("");
      setFolderId(undefined);
    }
  }, [open, prefill]);

  const isPending = createMutation.isPending;
  const canSubmit = !!title.trim() && !isPending;

  const handleClose = () => {
    if (!isPending) onOpenChange(false);
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    createMutation.mutate(
      {
        title: title.trim(),
        description: description.trim() || undefined,
        dueDate: dueDate || undefined,
        targetFolderId: folderId,
        customerServiceFlowStepId: prefill?.customerServiceFlowStepId,
        serviceFlowStepDocumentId: prefill?.serviceFlowStepDocumentId,
      },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${dialogClass} sm:max-w-[520px] max-h-[90vh] flex flex-col gap-0 p-0`}>
        <DialogHeader className="px-6 pt-6 pb-4 border-b flex-shrink-0">
          <DialogTitle className={dialogTitleClass}>Solicitar documento ao cliente</DialogTitle>
          <DialogDescription>
            O cliente verá o pedido no portal e poderá enviar o arquivo por lá.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="document-request-title">
              Título <span className="text-de-danger">*</span>
            </Label>
            <Input
              id="document-request-title"
              className={inputClass}
              maxLength={200}
              placeholder="Ex.: Comprovante de residência"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="document-request-description">Descrição</Label>
            <Textarea
              id="document-request-description"
              rows={3}
              maxLength={2000}
              placeholder="Explique o que o cliente deve enviar (opcional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="document-request-due">Prazo</Label>
            <Input
              id="document-request-due"
              type="date"
              className={inputClass}
              min={todayInBrazil()}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={isPending}
            />
          </div>

          {customerFolderId && (
            <div className="space-y-2">
              <Label>Pasta de destino</Label>
              <div className="border rounded-md p-2 max-h-[200px] overflow-y-auto">
                {customerRoot ? (
                  <FolderPicker nodes={[customerRoot]} selectedId={folderId} onSelect={setFolderId} />
                ) : foldersFailed ? (
                  <InlineError onRetry={retryFolders} retrying={isRetryingFolders}>
                    Não foi possível carregar as pastas.
                  </InlineError>
                ) : folderTree ? (
                  <p className="m-0 p-2 text-[13px] text-de-ink-muted">
                    A pasta do cliente não foi encontrada.
                  </p>
                ) : (
                  <Skeleton className="h-24 w-full" />
                )}
              </div>
              <p className="m-0 text-xs text-de-ink-muted">
                {prefill
                  ? "Sem escolha, o arquivo vai para a pasta do serviço."
                  : "Sem escolha, o arquivo vai para a pasta do cliente."}
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t flex-shrink-0">
          <Button variant="secondary" onClick={handleClose} disabled={isPending}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={!canSubmit}>
            {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {isPending ? "Enviando…" : "Solicitar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
