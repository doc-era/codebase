"use client";

import { useState } from "react";
import { CheckCircle } from "lucide-react";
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

type ResolveAlertDialogProps = {
  alertId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onResolve: (alertId: string, notes: string) => Promise<void>;
};

export function ResolveAlertDialog({
  alertId,
  open,
  onOpenChange,
  onResolve,
}: ResolveAlertDialogProps) {
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!alertId || !notes.trim()) return;

    setIsSubmitting(true);
    try {
      await onResolve(alertId, notes);
      setNotes("");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            Resolver Alerta de Segurança
          </DialogTitle>
          <DialogDescription>
            Adicione notas sobre a resolução deste alerta. Isso ajudará na
            auditoria futura.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="resolution-notes">Notas de Resolução *</Label>
            <Textarea
              id="resolution-notes"
              placeholder="Descreva como o alerta foi investigado e resolvido..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={5}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground">
              Mínimo de 10 caracteres
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || notes.trim().length < 10}
          >
            {isSubmitting ? "Resolvendo..." : "Marcar como Resolvido"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

