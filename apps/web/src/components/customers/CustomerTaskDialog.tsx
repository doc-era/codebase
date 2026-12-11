"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button, InlineError } from "@/components/de";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCustomerDocumentsQuery } from "@/hooks/api/customers/use-customer-documents.query";
import {
  useCreateCustomerTask,
  useUpdateCustomerTask,
  type UpdateCustomerTaskInput,
} from "@/hooks/api/customers/use-customer-task.mutations";
import type { CustomerTask, CustomerTaskRecurrence } from "@/hooks/api/customers/use-customer-tasks.query";
import { dialogClass, dialogTitleClass, inputClass } from "./ui";

interface CustomerTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
  /** Set to edit an open task; omitted to create one. */
  task?: CustomerTask | null;
}

const NO_DOCUMENT = "none";

const RECURRENCE_OPTIONS: Array<{ value: CustomerTaskRecurrence; label: MessageKey }> = [
  { value: "none", label: "customers.taskDialog.recurrenceOptions.none" },
  { value: "monthly", label: "customers.taskDialog.recurrenceOptions.monthly" },
  { value: "quarterly", label: "customers.taskDialog.recurrenceOptions.quarterly" },
  { value: "yearly", label: "customers.taskDialog.recurrenceOptions.yearly" },
];

/** Today in Brazil as YYYY-MM-DD, the earliest allowed due date. */
const todayInBrazil = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export function CustomerTaskDialog({ open, onOpenChange, organizationId, customerId, task }: CustomerTaskDialogProps) {
  const t = useTranslations();
  const isEdit = !!task;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [recurrence, setRecurrence] = useState<CustomerTaskRecurrence>("none");
  const [documentId, setDocumentId] = useState(NO_DOCUMENT);
  const createMutation = useCreateCustomerTask(organizationId, customerId);
  const updateMutation = useUpdateCustomerTask(organizationId, customerId);

  const {
    data: documents,
    isError: documentsFailed,
    refetch: retryDocuments,
    isRefetching: isRetryingDocuments,
  } = useCustomerDocumentsQuery(organizationId, customerId, open);

  useEffect(() => {
    if (open) {
      setTitle(task?.title ?? "");
      setDescription(task?.description ?? "");
      setDueDate(task?.dueDate ?? "");
      setRecurrence(task?.recurrence ?? "none");
      setDocumentId(task?.document?.id ?? NO_DOCUMENT);
    }
  }, [open, task]);

  const isPending = createMutation.isPending || updateMutation.isPending;
  // An overdue task being edited keeps its past date; only a new date must be today or later.
  const minDate = task && task.dueDate < todayInBrazil() ? task.dueDate : todayInBrazil();
  const dueInPast = !!dueDate && dueDate < minDate;
  const canSubmit = !!title.trim() && !!dueDate && !dueInPast && !isPending;

  const documentOptions = documents?.data ?? [];
  const currentDocument = task?.document;
  const hasCurrentOption = !!currentDocument && documentOptions.some((d) => d.documentId === currentDocument.id);

  const handleClose = () => {
    if (!isPending) onOpenChange(false);
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    const onSuccess = () => onOpenChange(false);
    if (!task) {
      createMutation.mutate(
        {
          title: title.trim(),
          description: description.trim() || undefined,
          dueDate,
          recurrence,
          documentId: documentId === NO_DOCUMENT ? undefined : documentId,
        },
        { onSuccess }
      );
      return;
    }
    const input: UpdateCustomerTaskInput = {
      title: title.trim(),
      description: description.trim(),
      recurrence,
      documentId: documentId === NO_DOCUMENT ? null : documentId,
    };
    // Sending an unchanged past date would be refused
    if (dueDate !== task.dueDate) input.dueDate = dueDate;
    updateMutation.mutate({ taskId: task.id, input }, { onSuccess });
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${dialogClass} sm:max-w-[520px] max-h-[90vh] flex flex-col gap-0 p-0`}>
        <DialogHeader className="px-6 pt-6 pb-4 border-b flex-shrink-0">
          <DialogTitle className={dialogTitleClass}>{isEdit ? t("customers.taskDialog.editTitle") : t("customers.taskDialog.createTitle")}</DialogTitle>
          <DialogDescription>
            {t("customers.taskDialog.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="customer-task-title">
              {t("customers.taskDialog.title")} <span className="text-de-danger">*</span>
            </Label>
            <Input
              id="customer-task-title"
              className={inputClass}
              maxLength={200}
              placeholder={t("customers.taskDialog.titlePlaceholder")}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer-task-description">{t("customers.taskDialog.descriptionLabel")}</Label>
            <Textarea
              id="customer-task-description"
              rows={3}
              maxLength={2000}
              placeholder={t("customers.taskDialog.descriptionPlaceholder")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="customer-task-due">
                {t("customers.taskDialog.due")} <span className="text-de-danger">*</span>
              </Label>
              <Input
                id="customer-task-due"
                type="date"
                className={inputClass}
                min={minDate}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={isPending}
                aria-invalid={dueInPast}
              />
              {dueInPast && <p className="m-0 text-xs text-de-danger">{t("customers.taskDialog.duePast")}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-task-recurrence">{t("customers.taskDialog.recurrence")}</Label>
              <Select
                value={recurrence}
                onValueChange={(value) => setRecurrence(value as CustomerTaskRecurrence)}
                disabled={isPending}
              >
                <SelectTrigger id="customer-task-recurrence" className={inputClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RECURRENCE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {t(option.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer-task-document">{t("customers.taskDialog.document")}</Label>
            <Select value={documentId} onValueChange={setDocumentId} disabled={isPending}>
              <SelectTrigger id="customer-task-document" className={inputClass}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_DOCUMENT}>{t("customers.taskDialog.noDocument")}</SelectItem>
                {currentDocument && !hasCurrentOption && (
                  <SelectItem value={currentDocument.id}>{currentDocument.name}</SelectItem>
                )}
                {documentOptions.map((document) => (
                  <SelectItem key={document.documentId} value={document.documentId}>
                    {document.documentName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {documentsFailed && (
              <InlineError onRetry={retryDocuments} retrying={isRetryingDocuments}>
                {t("customers.taskDialog.documentsError")}
              </InlineError>
            )}
            <p className="m-0 text-xs text-de-ink-muted">
              {t("customers.taskDialog.documentHint")}
            </p>
          </div>
        </div>

        <DialogFooter className="px-6 py-4 border-t flex-shrink-0">
          <Button variant="secondary" onClick={handleClose} disabled={isPending}>
            {t("customers.taskDialog.cancel")}
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={!canSubmit}>
            {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {isPending ? t("customers.taskDialog.saving") : isEdit ? t("customers.taskDialog.save") : t("customers.taskDialog.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
