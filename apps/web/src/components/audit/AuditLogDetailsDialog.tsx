"use client";

import type { ReactNode } from "react";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge, PanelError, SkeletonLine } from "@/components/de";
import { useAuditLogDetailsQuery } from "@/hooks/api/audit";
import {
  actionLabel,
  actorName,
  actorTag,
  describeAction,
  displayIp,
  itemName,
  dayOfMonth,
  reasonText,
  placeOf,
  resourceLabel,
  severityBadge,
} from "./labels";

type AuditLogDetailsDialogProps = {
  organizationId: string;
  logId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-de-ink-muted">{label}</dt>
      <dd className="m-0 min-w-0 break-words">{children}</dd>
    </>
  );
}

function Json({ value }: { value: unknown }) {
  return (
    <pre className="m-0 overflow-x-auto rounded-de-sm bg-de-surface-sunken p-3 font-de-mono text-xs leading-5 text-de-ink">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

const sectionTitle = "m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase";

/** Side panel with everything recorded for one audit entry. */
export function AuditLogDetailsDialog({ organizationId, logId, open, onOpenChange }: AuditLogDetailsDialogProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const { data: log, isLoading, isError, refetch, isRefetching } = useAuditLogDetailsQuery({
    organizationId,
    logId,
  });
  const meta = log?.metadata;
  const name = log ? itemName(t, log) : null;
  const severity = log ? severityBadge(t, log.severity) : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 font-de-sans text-sm text-de-ink sm:max-w-[460px] [&>button]:hidden">
        <SheetHeader className="flex-row items-start justify-between gap-3 border-b border-de-border px-5 py-4 text-left">
          <div className="flex min-w-0 flex-col gap-1">
            <SheetTitle className="m-0 font-de-display text-lg leading-[26px] font-semibold text-de-ink">
              {log ? t("audit.details.heading", { actor: actorName(t, log), action: describeAction(t, log) }) : t("audit.details.title")}
            </SheetTitle>
            <SheetDescription className="m-0 text-[13px] text-de-ink-muted">
              {log
                ? t("audit.details.dateTime", {
                    weekday: format(new Date(log.createdAt), "EEEE", { locale: dateLocale }),
                    day: dayOfMonth(new Date(log.createdAt), dateLocale),
                    month: format(new Date(log.createdAt), "MMMM", { locale: dateLocale }),
                    year: format(new Date(log.createdAt), "yyyy", { locale: dateLocale }),
                    time: format(new Date(log.createdAt), "pp", { locale: dateLocale }),
                  })
                : " "}
            </SheetDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label={t("audit.details.close")}
            className="grid size-8 shrink-0 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {isError && !log ? (
            <PanelError title={t("audit.details.loadError")} onRetry={refetch} retrying={isRefetching} />
          ) : isLoading || !log ? (
            <div className="flex flex-col gap-3 px-5 py-4" aria-busy="true">
              <SkeletonLine className="h-4 w-2/3" />
              <SkeletonLine className="h-4 w-1/2" />
              <SkeletonLine className="h-4 w-3/4" />
            </div>
          ) : (
            <>
              <section className="flex flex-col gap-2.5 px-5 py-4">
                <h3 className={sectionTitle}>{t("audit.details.whatHappened")}</h3>
                <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-3 gap-y-2">
                  <Row label={t("audit.details.who")}>
                    {actorName(t, log)}
                    {log.metadata?.actor?.email && log.metadata.actor.email !== actorName(t, log) && (
                      <span className="block text-xs text-de-ink-muted">{log.metadata.actor.email}</span>
                    )}
                    {actorTag(t, log) && <span className="block text-xs text-de-ink-subtle">{actorTag(t, log)}</span>}
                  </Row>
                  <Row label={t("audit.details.action")}>{actionLabel(t, log.action)}</Row>
                  <Row label={t("audit.details.item")}>
                    {resourceLabel(t, log.resourceType)}
                    {name && <span className="block text-de-ink-muted">{t("audit.details.quotedName", { name })}</span>}
                  </Row>
                  {log.resourceId && (
                    <Row label={t("audit.details.itemId")}>
                      <span className="font-de-mono text-xs">{log.resourceId}</span>
                    </Row>
                  )}
                  <Row label={t("audit.details.severity")}>
                    <Badge tone={severity!.tone}>{severity!.label}</Badge>
                  </Row>
                  {meta?.reason && <Row label={t("audit.details.reason")}>{reasonText(t, meta.reason)}</Row>}
                </dl>
              </section>

              <section className="flex flex-col gap-2.5 border-t border-de-border px-5 py-4">
                <h3 className={sectionTitle}>{t("audit.details.where")}</h3>
                <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-3 gap-y-2">
                  <Row label={t("audit.details.ip")}>
                    <span className="font-de-mono text-xs">{displayIp(log.ipAddress) ?? t("audit.details.notRecorded")}</span>
                  </Row>
                  <Row label={t("audit.details.place")}>{placeOf(log.geolocation) ?? t("audit.details.notRecorded")}</Row>
                  <Row label={t("audit.details.browser")}>
                    <span className="text-xs text-de-ink-muted">{log.userAgent ?? t("audit.details.notRecorded")}</span>
                  </Row>
                </dl>
              </section>

              {(meta?.before || meta?.after || meta?.details) && (
                <section className="flex flex-col gap-3 border-t border-de-border px-5 py-4">
                  <h3 className={sectionTitle}>{t("audit.details.recordedData")}</h3>
                  {meta.before && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-de-ink-muted">{t("audit.details.before")}</span>
                      <Json value={meta.before} />
                    </div>
                  )}
                  {meta.after && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-de-ink-muted">{t("audit.details.after")}</span>
                      <Json value={meta.after} />
                    </div>
                  )}
                  {meta.details && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-de-ink-muted">{t("audit.details.details")}</span>
                      <Json value={meta.details} />
                    </div>
                  )}
                </section>
              )}

              <p className="m-0 border-t border-de-border px-5 py-3 font-de-mono text-[11px] text-de-ink-subtle">
                {t("audit.details.record", { id: log.id })}
              </p>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
