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
import { dialogClass, dialogTitleClass, inputClass, labelClass } from "../../ui";

interface AcceptDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  suggestedDate: SuggestedDocumentDate | null;
  onConfirm: (customLabel?: string) => void;
  isLoading?: boolean;
}

export function AcceptDateDialog({
  open,
  onOpenChange,
  suggestedDate,
  onConfirm,
  isLoading = false,
}: AcceptDateDialogProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [customLabel, setCustomLabel] = useState("");

  // Reset label when dialog opens
  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen && suggestedDate) {
      setCustomLabel(suggestedDate.labelSuggestion);
    }
    onOpenChange(newOpen);
  };

  const handleConfirm = () => {
    onConfirm(customLabel || undefined);
  };

  if (!suggestedDate) return null;

  const formattedDate = format(new Date(suggestedDate.suggestedDate), "P", { locale: dateLocale });

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={`${dialogClass} sm:max-w-[440px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{t("documents.dates.acceptDialog.title")}</DialogTitle>
          <DialogDescription>{t("documents.dates.acceptDialog.description")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1">
            <span className={labelClass}>{t("documents.dates.acceptDialog.dateLabel")}</span>
            <span className="font-de-mono text-lg leading-6 font-semibold tabular-nums">{formattedDate}</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="label" className={labelClass}>
              {t("documents.dates.acceptDialog.labelLabel")}
            </label>
            <input
              id="label"
              className={inputClass}
              placeholder={t("documents.dates.acceptDialog.placeholder")}
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              maxLength={255}
            />
            <p className="m-0 text-xs leading-4 text-de-ink-subtle">{t("documents.dates.acceptDialog.hint")}</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => handleOpenChange(false)} disabled={isLoading}>
            {t("documents.dates.acceptDialog.cancel")}
          </Button>
          <Button variant="primary" onClick={handleConfirm} disabled={isLoading || !customLabel}>
            {isLoading ? t("documents.dates.acceptDialog.confirming") : t("documents.dates.acceptDialog.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
