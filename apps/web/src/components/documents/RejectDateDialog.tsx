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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { SuggestedDocumentDate } from "@/types/suggested-date";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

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

  const formattedDate = format(
    new Date(suggestedDate.suggestedDate),
    "dd/MM/yyyy",
    { locale: ptBR }
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Rejeitar Data Sugerida</DialogTitle>
          <DialogDescription>
            A data será marcada como rejeitada e não aparecerá mais nas
            sugestões.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Data</Label>
            <div className="text-lg font-semibold">
              {formattedDate} - {suggestedDate.labelSuggestion}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Motivo da Rejeição (Opcional)</Label>
            <Textarea
              id="reason"
              placeholder="Ex: Data incorreta, não se aplica..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={3}
            />
            <p className="text-sm text-muted-foreground">
              {reason.length}/500 caracteres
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
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={isLoading}
          >
            {isLoading ? "Rejeitando..." : "Rejeitar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
