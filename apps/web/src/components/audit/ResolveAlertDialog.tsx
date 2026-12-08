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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/de";

type ResolveAlertDialogProps = {
  alertId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onResolve: (alertId: string, notes: string) => Promise<void>;
};

const MIN_NOTES = 10;

export function ResolveAlertDialog({ alertId, open, onOpenChange, onResolve }: ResolveAlertDialogProps) {
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const remaining = MIN_NOTES - notes.trim().length;

  const handleSubmit = async () => {
    if (!alertId || remaining > 0) return;
    setIsSubmitting(true);
    try {
      await onResolve(alertId, notes.trim());
      setNotes("");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md font-de-sans">
        <DialogHeader>
          <DialogTitle className="font-de-display">Resolver alerta</DialogTitle>
          <DialogDescription>
            Conte o que foi verificado e o que foi feito. A nota fica no registro junto com o alerta.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="resolution-notes">Nota de resolução</Label>
          <Textarea
            id="resolution-notes"
            placeholder="Ex.: Conferi com a pessoa; os downloads eram para a auditoria anual."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={5}
            className="resize-none"
          />
          <p className="m-0 text-xs text-de-ink-subtle" aria-live="polite">
            {remaining > 0 ? `Pelo menos mais ${remaining} ${remaining === 1 ? "caractere" : "caracteres"}.` : " "}
          </p>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={isSubmitting || remaining > 0}>
            Marcar como resolvido
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
