"use client";

import type { ReactNode } from "react";
import { format } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge, PanelError, SkeletonLine } from "@/components/de";
import { useAuditLogDetailsQuery } from "@/hooks/api/audit";
import { ACTION_LABELS, RESOURCE_LABELS, SEVERITY, actorName, actorTag, describeAction, displayIp, itemName, placeOf } from "./labels";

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
  const dateLocale = useDateFnsLocale();
  const { data: log, isLoading, isError, refetch, isRefetching } = useAuditLogDetailsQuery({
    organizationId,
    logId,
  });
  const meta = log?.metadata;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 font-de-sans text-sm text-de-ink sm:max-w-[460px] [&>button]:hidden">
        <SheetHeader className="flex-row items-start justify-between gap-3 border-b border-de-border px-5 py-4 text-left">
          <div className="flex min-w-0 flex-col gap-1">
            <SheetTitle className="m-0 font-de-display text-lg leading-[26px] font-semibold text-de-ink">
              {log ? `${actorName(log)} ${describeAction(log)}` : "Registro de auditoria"}
            </SheetTitle>
            <SheetDescription className="m-0 text-[13px] text-de-ink-muted">
              {log ? format(new Date(log.createdAt), "EEEE, dd 'de' MMMM 'de' yyyy 'às' HH:mm:ss", { locale: dateLocale }) : " "}
            </SheetDescription>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Fechar"
            className="grid size-8 shrink-0 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {isError && !log ? (
            <PanelError title="Não foi possível carregar o registro" onRetry={refetch} retrying={isRefetching} />
          ) : isLoading || !log ? (
            <div className="flex flex-col gap-3 px-5 py-4" aria-busy="true">
              <SkeletonLine className="h-4 w-2/3" />
              <SkeletonLine className="h-4 w-1/2" />
              <SkeletonLine className="h-4 w-3/4" />
            </div>
          ) : (
            <>
              <section className="flex flex-col gap-2.5 px-5 py-4">
                <h3 className={sectionTitle}>O que aconteceu</h3>
                <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-3 gap-y-2">
                  <Row label="Quem">
                    {actorName(log)}
                    {log.metadata?.actor?.email && log.metadata.actor.email !== actorName(log) && (
                      <span className="block text-xs text-de-ink-muted">{log.metadata.actor.email}</span>
                    )}
                    {actorTag(log) && <span className="block text-xs text-de-ink-subtle">{actorTag(log)}</span>}
                  </Row>
                  <Row label="Ação">{ACTION_LABELS[log.action] ?? log.action}</Row>
                  <Row label="Item">
                    {RESOURCE_LABELS[log.resourceType] ?? log.resourceType}
                    {itemName(log) && <span className="block text-de-ink-muted">“{itemName(log)}”</span>}
                  </Row>
                  {log.resourceId && (
                    <Row label="ID do item">
                      <span className="font-de-mono text-xs">{log.resourceId}</span>
                    </Row>
                  )}
                  <Row label="Gravidade">
                    <Badge tone={SEVERITY[log.severity]?.tone ?? "neutral"}>{SEVERITY[log.severity]?.label ?? log.severity}</Badge>
                  </Row>
                  {meta?.reason && <Row label="Motivo">{meta.reason}</Row>}
                </dl>
              </section>

              <section className="flex flex-col gap-2.5 border-t border-de-border px-5 py-4">
                <h3 className={sectionTitle}>De onde</h3>
                <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-3 gap-y-2">
                  <Row label="Endereço IP">
                    <span className="font-de-mono text-xs">{displayIp(log.ipAddress) ?? "Não registrado"}</span>
                  </Row>
                  <Row label="Local">{placeOf(log.geolocation) ?? "Não registrado"}</Row>
                  <Row label="Navegador">
                    <span className="text-xs text-de-ink-muted">{log.userAgent ?? "Não registrado"}</span>
                  </Row>
                </dl>
              </section>

              {(meta?.before || meta?.after || meta?.details) && (
                <section className="flex flex-col gap-3 border-t border-de-border px-5 py-4">
                  <h3 className={sectionTitle}>Dados registrados</h3>
                  {meta.before && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-de-ink-muted">Antes</span>
                      <Json value={meta.before} />
                    </div>
                  )}
                  {meta.after && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-de-ink-muted">Depois</span>
                      <Json value={meta.after} />
                    </div>
                  )}
                  {meta.details && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-de-ink-muted">Detalhes</span>
                      <Json value={meta.details} />
                    </div>
                  )}
                </section>
              )}

              <p className="m-0 border-t border-de-border px-5 py-3 font-de-mono text-[11px] text-de-ink-subtle">
                Registro {log.id}
              </p>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
