"use client";

import { useState, useEffect } from "react";
import { Info, Loader2 } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/de";
import { parseDate } from "@/lib/baseUtils";
import { DocumentDate } from "@/types/document";
import { useResolveDocumentDateMutation } from "@/hooks/api/documents/dates/use-resolve-document-date.mutation";
import { dialogClass, dialogTitleClass, labelClass, textareaClass } from "../../ui";

interface ResolveDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: DocumentDate | null;
  organizationId: string;
  documentId: string;
}

export function ResolveDateDialog({ open, onOpenChange, date, organizationId, documentId }: ResolveDateDialogProps) {
  const dateLocale = useDateFnsLocale();
  const [resolved, setResolved] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState("");

  const resolveMutation = useResolveDocumentDateMutation({
    organizationId,
    documentId,
    dateId: date?.id || "",
  });

  // Reset form when dialog opens with date data
  useEffect(() => {
    if (open && date) {
      setResolved(date.resolved);
      setResolutionNotes(date.resolutionNotes || "");
    }
  }, [open, date]);

  const handleSubmit = async () => {
    if (!date) return;

    await resolveMutation.mutateAsync({
      resolved: true,
      resolutionNotes: resolutionNotes.trim() || undefined,
    });

    onOpenChange(false);
  };

  const handleCancel = () => {
    onOpenChange(false);
  };

  if (!date) return null;

  const formattedDate = format(parseDate(date.date), "PPP", { locale: dateLocale });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${dialogClass} sm:max-w-[500px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>Resolver data: {date.label}</DialogTitle>
          <DialogDescription>Gerencie o status de resolução desta data importante.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>Data</span>
            <div className="rounded-de-md border border-de-border bg-de-surface-sunken px-3 py-2 text-sm text-de-ink">
              {formattedDate}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="resolved"
              checked={resolved}
              onCheckedChange={(checked) => setResolved(checked as boolean)}
              disabled={resolveMutation.isPending}
            />
            <label
              htmlFor="resolved"
              className={`${labelClass} peer-disabled:cursor-not-allowed peer-disabled:opacity-70`}
            >
              Marcar como resolvida
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="notes" className={labelClass}>
              Notas de resolução (opcional)
            </label>
            <textarea
              id="notes"
              className={textareaClass}
              placeholder="Ex: Documento renovado, prazo estendido, etc."
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              disabled={resolveMutation.isPending}
              rows={4}
              maxLength={1000}
            />
            <p className="m-0 font-de-mono text-xs leading-4 text-de-ink-subtle tabular-nums">
              {resolutionNotes.length}/1000 caracteres
            </p>
          </div>

          {date.resolved && date.resolvedBy && (
            <div className="flex items-start gap-2 rounded-de-md bg-de-brand-soft px-3 py-2 text-[13px] leading-[18px] text-de-brand-ink">
              <Info className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <p className="m-0">
                <strong className="font-semibold">Resolvida anteriormente por:</strong> {date.resolvedBy.firstName}{" "}
                {date.resolvedBy.lastName}
                {date.resolvedAt && (
                  <> em {format(new Date(date.resolvedAt), "PPP 'às' HH:mm", { locale: dateLocale })}</>
                )}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={handleCancel} disabled={resolveMutation.isPending}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={resolveMutation.isPending}>
            {resolveMutation.isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Salvando...
              </>
            ) : (
              "Salvar"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
