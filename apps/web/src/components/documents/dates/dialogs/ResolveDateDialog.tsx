"use client";

import { useState, useEffect } from "react";
import { Info, Loader2 } from "lucide-react";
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
  const t = useTranslations();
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
          <DialogTitle className={dialogTitleClass}>{t("documents.dates.resolveDialog.title", { label: date.label })}</DialogTitle>
          <DialogDescription>{t("documents.dates.resolveDialog.description")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <span className={labelClass}>{t("documents.dates.resolveDialog.dateLabel")}</span>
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
              {t("documents.dates.resolveDialog.markResolved")}
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="notes" className={labelClass}>
              {t("documents.dates.resolveDialog.notesLabel")}
            </label>
            <textarea
              id="notes"
              className={textareaClass}
              placeholder={t("documents.dates.resolveDialog.notesPlaceholder")}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              disabled={resolveMutation.isPending}
              rows={4}
              maxLength={1000}
            />
            <p className="m-0 font-de-mono text-xs leading-4 text-de-ink-subtle tabular-nums">
              {t("documents.dates.resolveDialog.counter", { count: resolutionNotes.length })}
            </p>
          </div>

          {date.resolved && date.resolvedBy && (
            <div className="flex items-start gap-2 rounded-de-md bg-de-brand-soft px-3 py-2 text-[13px] leading-[18px] text-de-brand-ink">
              <Info className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <p className="m-0">
                <strong className="font-semibold">{t("documents.dates.resolveDialog.previouslyLabel")}</strong>{" "}
                {date.resolvedAt
                  ? t("documents.dates.resolveDialog.previouslyByAt", {
                      name: `${date.resolvedBy.firstName} ${date.resolvedBy.lastName}`,
                      when: format(new Date(date.resolvedAt), "PPPp", { locale: dateLocale }),
                    })
                  : t("documents.dates.resolveDialog.previouslyBy", {
                      name: `${date.resolvedBy.firstName} ${date.resolvedBy.lastName}`,
                    })}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={handleCancel} disabled={resolveMutation.isPending}>
            {t("documents.dates.resolveDialog.cancel")}
          </Button>
          <Button variant="primary" onClick={handleSubmit} disabled={resolveMutation.isPending}>
            {resolveMutation.isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                {t("documents.dates.resolveDialog.saving")}
              </>
            ) : (
              t("documents.dates.resolveDialog.save")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
