"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Pencil, Trash2 } from "lucide-react";
import { Badge, Button, InlineError, SkeletonLine } from "@/components/de";
import {
  dialogClass,
  dialogTitleClass,
  iconButtonClass,
  inputClass,
  labelClass,
} from "@/components/customers/ui";
import { useListServiceFlowStepDocumentsQuery } from "@/hooks/api/service-flows/use-list-service-flow-step-documents.query";
import { useCreateServiceFlowStepDocumentMutation } from "@/hooks/api/service-flows/use-create-service-flow-step-document.mutation";
import { useUpdateServiceFlowStepDocumentMutation } from "@/hooks/api/service-flows/use-update-service-flow-step-document.mutation";
import { useDeleteServiceFlowStepDocumentMutation } from "@/hooks/api/service-flows/use-delete-service-flow-step-document.mutation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  organizationId: string;
  serviceFlowId: string;
  stepId: string;
  stepName: string;
  stepDescription: string | null;
  onDeleteStep: () => void;
};

export function ServiceFlowStepDocumentsPanel({
  organizationId,
  serviceFlowId,
  stepId,
  stepName,
  stepDescription,
  onDeleteStep,
}: Props) {
  const t = useTranslations();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<{
    id: string;
    name: string;
    isRequired: boolean;
  } | null>(null);
  const [documentName, setDocumentName] = useState("");
  const [isRequired, setIsRequired] = useState(false);

  const { data: documentsData, isLoading, isError, refetch, isRefetching } =
    useListServiceFlowStepDocumentsQuery({
      organizationId,
      serviceFlowId,
      stepId,
      enabled: true,
    });

  const createMutation = useCreateServiceFlowStepDocumentMutation({
    organizationId,
    serviceFlowId,
    stepId,
  });

  const updateMutation = useUpdateServiceFlowStepDocumentMutation({
    organizationId,
    serviceFlowId,
    stepId,
    documentId: editingDocument?.id || "",
  });

  const deleteMutation = useDeleteServiceFlowStepDocumentMutation({
    organizationId,
    serviceFlowId,
    stepId,
  });

  const documents = documentsData?.data || [];

  const handleCreate = () => {
    if (!documentName.trim()) return;

    createMutation.mutate(
      {
        name: documentName.trim(),
        isRequired,
      },
      {
        onSuccess: () => {
          setIsCreateDialogOpen(false);
          setDocumentName("");
          setIsRequired(false);
        },
      }
    );
  };

  const handleEdit = (document: {
    id: string;
    name: string;
    isRequired: boolean;
  }) => {
    setEditingDocument(document);
    setDocumentName(document.name);
    setIsRequired(document.isRequired);
  };

  const handleUpdate = () => {
    if (!editingDocument || !documentName.trim()) return;

    updateMutation.mutate(
      {
        name: documentName.trim(),
        isRequired,
      },
      {
        onSuccess: () => {
          setEditingDocument(null);
          setDocumentName("");
          setIsRequired(false);
        },
      }
    );
  };

  const handleDelete = (documentId: string) => {
    if (confirm(t("customers.serviceFlows.docs.confirmRemove"))) {
      deleteMutation.mutate(documentId);
    }
  };

  const closeDialogs = () => {
    setIsCreateDialogOpen(false);
    setEditingDocument(null);
    setDocumentName("");
    setIsRequired(false);
  };

  const formDialog = (editing: boolean) => (
    <Dialog open={editing ? !!editingDocument : isCreateDialogOpen} onOpenChange={(open) => !open && closeDialogs()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{editing ? t("customers.serviceFlows.docs.dialog.editTitle") : t("customers.serviceFlows.docs.dialog.addTitle")}</DialogTitle>
          <DialogDescription>{t("customers.serviceFlows.docs.dialog.description", { step: stepName })}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="document-name" className={labelClass}>
              {t("customers.serviceFlows.docs.dialog.name")}
            </label>
            <input
              id="document-name"
              className={inputClass}
              value={documentName}
              onChange={(e) => setDocumentName(e.target.value)}
              placeholder={t("customers.serviceFlows.docs.dialog.namePlaceholder")}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--de-brand)]"
              checked={isRequired}
              onChange={(e) => setIsRequired(e.target.checked)}
            />
            {t("customers.serviceFlows.docs.requiredBadge")}
          </label>
        </div>
        <DialogFooter>
          <Button onClick={closeDialogs}>{t("customers.serviceFlows.docs.dialog.cancel")}</Button>
          <Button
            variant="primary"
            onClick={editing ? handleUpdate : handleCreate}
            disabled={(editing ? updateMutation.isPending : createMutation.isPending) || !documentName.trim()}
          >
            {editing ? t("customers.serviceFlows.docs.dialog.save") : t("customers.serviceFlows.docs.dialog.addTitle")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <div className="border-b border-de-border px-5 py-4">
        <p className="m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
          {t("customers.serviceFlows.docs.selected")}
        </p>
        <h2 className="m-0 mt-1 font-de-display text-[15px] leading-[22px] font-semibold">{stepName}</h2>
        {stepDescription && <p className="m-0 mt-1 text-[13px] text-de-ink-muted">{stepDescription}</p>}
      </div>

      <div className="px-5 py-4">
        <div className="flex items-center justify-between pb-2">
          <span className={labelClass}>{t("customers.serviceFlows.docs.required")}</span>
          <Button size="sm" onClick={() => setIsCreateDialogOpen(true)}>
            {t("customers.serviceFlows.docs.add")}
          </Button>
        </div>
        {isLoading ? (
          <SkeletonLine className="h-9 w-full" />
        ) : isError ? (
          <InlineError onRetry={refetch} retrying={isRefetching}>
            {t("customers.serviceFlows.docs.loadError")}
          </InlineError>
        ) : documents.length === 0 ? (
          <p className="m-0 border-t border-de-border pt-3 text-[13px] text-de-ink-muted">{t("customers.serviceFlows.docs.empty")}</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {documents.map((doc) => (
              <li key={doc.id} className="flex min-h-10 items-center gap-2 border-t border-de-border">
                <span className="min-w-0 flex-1 break-words">{doc.name}</span>
                <Badge tone={doc.isRequired ? "info" : "neutral"} dot={false}>
                  {doc.isRequired ? t("customers.serviceFlows.docs.requiredBadge") : t("customers.serviceFlows.docs.optionalBadge")}
                </Badge>
                <button type="button" aria-label={t("customers.serviceFlows.docs.editAria", { name: doc.name })} className={iconButtonClass} onClick={() => handleEdit(doc)}>
                  <Pencil />
                </button>
                <button type="button" aria-label={t("customers.serviceFlows.docs.removeAria", { name: doc.name })} className={iconButtonClass} onClick={() => handleDelete(doc.id)}>
                  <Trash2 />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-auto border-t border-de-border px-5 py-3">
        <Button variant="ghost" size="sm" className="text-de-danger hover:text-de-danger" onClick={onDeleteStep}>
          {t("customers.serviceFlows.docs.deleteStep")}
        </Button>
      </div>

      {formDialog(false)}
      {formDialog(true)}
    </>
  );
}
