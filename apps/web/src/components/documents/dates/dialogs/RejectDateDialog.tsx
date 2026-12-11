"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/de";
import { SuggestedDocumentDate } from "@/types/suggested-date";
import { dialogClass, dialogTitleClass, labelClass, textareaClass } from "../../ui";

interface RejectDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suggestedDate: SuggestedDocumentDate | null;
  onConfirm: (reason?: string) => void;
  isLoading?: boolean;
}

export function RejectDateDialog({
  open,
  onOpenChange,
  suggestedDate,
  onConfirm,
  isLoading = false,
}: RejectDateDialogProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [reason, setReason] = useState("");

  // Reset reason when dialog opens
  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen) {
      setReason("");
    }
    onOpenChange(newOpen);
  };

  const handleConfirm = () => {
    onConfirm(reason || undefined);
  };

  if (!suggestedDate) return null;

  const formattedDate = format(new Date(suggestedDate.suggestedDate), "P", { locale: dateLocale });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={`${dialogClass} sm:max-w-[440px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{t("documents.dates.rejectDialog.title")}</DialogTitle>
          <DialogDescription>{t("documents.dates.rejectDialog.description")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1">
            <span className={labelClass}>{t("documents.dates.rejectDialog.dateLabel")}</span>
            <span className="text-base leading-6 font-semibold">
              <span className="font-de-mono tabular-nums">{formattedDate}</span> – {suggestedDate.labelSuggestion}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="reason" className={labelClass}>
              {t("documents.dates.rejectDialog.reasonLabel")}
            </label>
            <textarea
              id="reason"
              className={textareaClass}
              placeholder={t("documents.dates.rejectDialog.placeholder")}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
            />
            <p className="m-0 font-de-mono text-xs leading-4 text-de-ink-subtle tabular-nums">
              {t("documents.dates.rejectDialog.counter", { count: reason.length })}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => handleOpenChange(false)} disabled={isLoading}>
            {t("documents.dates.rejectDialog.cancel")}
          </Button>
          <Button variant="danger" onClick={handleConfirm} disabled={isLoading}>
            {isLoading ? t("documents.dates.rejectDialog.confirming") : t("documents.dates.rejectDialog.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
