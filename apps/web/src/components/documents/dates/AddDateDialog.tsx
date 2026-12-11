"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Button, InlineError } from "@/components/de";
import { useCreateDocumentDateMutation } from "@/hooks/api/documents/dates/use-create-document-date.mutation";
import { datePickerClass, dialogClass, dialogTitleClass, inputClass, labelClass } from "../ui";

interface AddDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  documentId: string;
}

export function AddDateDialog({ open, onOpenChange, organizationId, documentId }: AddDateDialogProps) {
  const t = useTranslations();
  const [dateLabel, setDateLabel] = useState("");
  const [dateValue, setDateValue] = useState("");

  const createDateMutation = useCreateDocumentDateMutation({ organizationId, documentId });

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setDateLabel("");
      setDateValue("");
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!dateLabel.trim() || !dateValue) return;

    createDateMutation.mutate(
      { label: dateLabel.trim(), date: dateValue },
      {
        onSuccess: () => {
          setDateLabel("");
          setDateValue("");
          onOpenChange(false);
        },
      }
    );
  };

  const handleClose = () => {
    if (!createDateMutation.isPending) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${dialogClass} sm:max-w-[440px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{t("documents.dates.add.title")}</DialogTitle>
          <DialogDescription>{t("documents.dates.add.description")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          {createDateMutation.isError && <InlineError>{t("documents.dates.add.error")}</InlineError>}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="date-label" className={labelClass}>
              {t("documents.dates.add.descriptionLabel")} <span className="text-de-danger">*</span>
            </label>
            <input
              id="date-label"
              className={inputClass}
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              placeholder={t("documents.dates.add.placeholder")}
              disabled={createDateMutation.isPending}
              autoFocus
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span id="date-value-label" className={labelClass}>
              {t("documents.dates.add.dateLabel")} <span className="text-de-danger">*</span>
            </span>
            <DatePicker
              value={dateValue}
              onChange={setDateValue}
              disabled={createDateMutation.isPending}
              className={datePickerClass}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={handleClose} disabled={createDateMutation.isPending}>
            {t("documents.dates.add.cancel")}
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={createDateMutation.isPending || !dateLabel.trim() || !dateValue}
          >
            {createDateMutation.isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                {t("documents.dates.add.submitting")}
              </>
            ) : (
              t("documents.dates.add.submit")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
