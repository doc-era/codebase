"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();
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
          <DialogTitle className="font-de-display">{t("audit.security.resolveDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("audit.security.resolveDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="resolution-notes">{t("audit.security.resolveDialog.notesLabel")}</Label>
          <Textarea
            id="resolution-notes"
            placeholder={t("audit.security.resolveDialog.notesPlaceholder")}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={5}
            className="resize-none"
          />
          <p className="m-0 text-xs text-de-ink-subtle" aria-live="polite">
            {remaining > 0 ? t("audit.security.resolveDialog.remaining", { count: remaining }) : " "}
          </p>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            {t("audit.security.resolveDialog.cancel")}
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={isSubmitting || remaining > 0}>
            {t("audit.security.resolveDialog.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
