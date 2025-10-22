"use client";

import { useState } from "react";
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
import { SuggestedDocumentDate } from "@/types/suggested-date";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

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

  const formattedDate = format(
    new Date(suggestedDate.suggestedDate),
    "dd/MM/yyyy",
    { locale: ptBR }
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Aceitar Data Sugerida</DialogTitle>
          <DialogDescription>
            A data será adicionada às datas importantes do documento.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Data</Label>
            <div className="text-lg font-semibold">{formattedDate}</div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="label">Rótulo da Data</Label>
            <Input
              id="label"
              placeholder="Ex: Vencimento, Prazo, Validade..."
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              maxLength={255}
            />
            <p className="text-sm text-muted-foreground">
              Você pode personalizar o rótulo ou manter a sugestão
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isLoading}
          >
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={isLoading || !customLabel}>
            {isLoading ? "Aceitando..." : "Aceitar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
