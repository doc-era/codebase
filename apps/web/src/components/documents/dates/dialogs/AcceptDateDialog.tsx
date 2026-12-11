"use client";

import { useState } from "react";
import { format } from "date-fns";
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
          <DialogTitle className={dialogTitleClass}>Aceitar data sugerida</DialogTitle>
          <DialogDescription>A data será adicionada às datas importantes do documento.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1">
            <span className={labelClass}>Data</span>
            <span className="font-de-mono text-lg leading-6 font-semibold tabular-nums">{formattedDate}</span>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="label" className={labelClass}>
              Rótulo da data
            </label>
            <input
              id="label"
              className={inputClass}
              placeholder="Ex: Vencimento, Prazo, Validade..."
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              maxLength={255}
            />
            <p className="m-0 text-xs leading-4 text-de-ink-subtle">Você pode personalizar o rótulo ou manter a sugestão</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => handleOpenChange(false)} disabled={isLoading}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleConfirm} disabled={isLoading || !customLabel}>
            {isLoading ? "Aceitando..." : "Aceitar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
