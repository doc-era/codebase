"use client";

import type { ReactNode } from "react";
import { format, isPast } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { ShieldCheck } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge, InlineError, Panel, PanelEmpty, PanelError, PanelHeader, SectionTitle, SkeletonLine } from "@/components/de";
import { useVersionSignaturesQuery } from "@/hooks/api/documents/use-version-signatures.query";
import { ExistingSignature } from "@/types/document";
import { dialogClass, dialogTitleClass } from "../ui";

interface ViewSignaturesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  documentId: string;
  versionId: string;
  versionNumber: number;
}

function Field({ label, children, mono }: { label: string; children: ReactNode; mono?: boolean }) {
  return (
    <>
      <dt className="text-de-ink-muted">{label}</dt>
      <dd className={mono ? "m-0 min-w-0 font-de-mono text-xs break-all" : "m-0 min-w-0 break-words"}>{children}</dd>
    </>
  );
}

const dlClass = "m-0 grid grid-cols-[150px_1fr] gap-x-3 gap-y-2 text-[13px] leading-[18px]";

function SignatureCard({ signature }: { signature: ExistingSignature }) {
  const dateLocale = useDateFnsLocale();
  const isCertExpired = signature.certificateValidTo ? isPast(new Date(signature.certificateValidTo)) : false;
  const hasCertificate = signature.certificateIssuer || signature.certificateSerialNumber;
  const hasMetadata = signature.signatureReason || signature.signatureLocation || signature.signatureContactInfo;

  return (
    <Panel>
      <PanelHeader
        size="sm"
        title={signature.signerName || "Assinante não identificado"}
        actions={isCertExpired && <Badge tone="danger">Certificado expirado</Badge>}
      />
      <div className="flex flex-col gap-4 px-5 py-4">
        {(signature.signerOrganization || signature.signingTime) && (
          <dl className={dlClass}>
            {signature.signerOrganization && <Field label="Organização">{signature.signerOrganization}</Field>}
            {signature.signingTime && (
              <Field label="Data da assinatura">
                {format(new Date(signature.signingTime), "PPpp", { locale: dateLocale })}
              </Field>
            )}
          </dl>
        )}

        {hasCertificate && (
          <div className="flex flex-col gap-2 border-t border-de-border pt-4">
            <SectionTitle>Informações do certificado</SectionTitle>
            <dl className={dlClass}>
              {signature.certificateIssuer && (
                <Field label="Emissor">
                  <span className="break-all">{signature.certificateIssuer}</span>
                </Field>
              )}
              {signature.certificateSerialNumber && (
                <Field label="Número de série" mono>
                  {signature.certificateSerialNumber}
                </Field>
              )}
              {signature.certificateValidFrom && signature.certificateValidTo && (
                <Field label="Validade do certificado">
                  {format(new Date(signature.certificateValidFrom), "P", { locale: dateLocale })} até{" "}
                  {format(new Date(signature.certificateValidTo), "P", { locale: dateLocale })}
                </Field>
              )}
            </dl>
          </div>
        )}

        {hasMetadata && (
          <div className="flex flex-col gap-2 border-t border-de-border pt-4">
            <SectionTitle>Metadados da assinatura</SectionTitle>
            <dl className={dlClass}>
              {signature.signatureReason && <Field label="Motivo">{signature.signatureReason}</Field>}
              {signature.signatureLocation && <Field label="Localização">{signature.signatureLocation}</Field>}
              {signature.signatureContactInfo && <Field label="Contato">{signature.signatureContactInfo}</Field>}
              {signature.signatureFieldName && (
                <Field label="Campo de assinatura" mono>
                  {signature.signatureFieldName}
                </Field>
              )}
            </dl>
          </div>
        )}

        {signature.extractionError && (
          <InlineError>
            <strong className="font-semibold">Erro na extração:</strong> {signature.extractionError}
          </InlineError>
        )}
      </div>
    </Panel>
  );
}

export function ViewSignaturesDialog({
  open,
  onOpenChange,
  organizationId,
  documentId,
  versionId,
  versionNumber,
}: ViewSignaturesDialogProps) {
  const { data, isLoading, isError, refetch, isRefetching } = useVersionSignaturesQuery({
    organizationId,
    documentId,
    versionId,
    enabled: open,
  });

  const signatures = data?.signatures || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${dialogClass} max-h-[85vh] overflow-y-auto sm:max-w-2xl`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>Assinaturas digitais · versão {versionNumber}</DialogTitle>
          <DialogDescription>Assinaturas digitais encontradas nesta versão do documento</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          {isLoading && (
            <div className="flex flex-col gap-3" aria-busy="true">
              <SkeletonLine className="h-40 w-full rounded-de-lg" />
              <SkeletonLine className="h-40 w-full rounded-de-lg" />
            </div>
          )}

          {isError && (
            <Panel>
              <PanelError title="Não foi possível carregar as assinaturas" onRetry={() => refetch()} retrying={isRefetching}>
                Erro ao carregar assinaturas. Tente novamente.
              </PanelError>
            </Panel>
          )}

          {!isLoading && !isError && signatures.length === 0 && (
            <Panel>
              <PanelEmpty icon={<ShieldCheck strokeWidth={1.75} />} title="Nenhuma assinatura digital">
                Nenhuma assinatura digital foi encontrada nesta versão.
              </PanelEmpty>
            </Panel>
          )}

          {!isLoading && !isError && signatures.length > 0 && (
            <>
              <p className="m-0 text-[13px] text-de-ink-muted">
                {signatures.length} {signatures.length === 1 ? "assinatura encontrada" : "assinaturas encontradas"}
              </p>
              {signatures.map((signature) => (
                <SignatureCard key={signature.id} signature={signature} />
              ))}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
