"use client";

import type { ReactNode } from "react";
import { format, isPast } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const isCertExpired = signature.certificateValidTo ? isPast(new Date(signature.certificateValidTo)) : false;
  const hasCertificate = signature.certificateIssuer || signature.certificateSerialNumber;
  const signedAtText = signature.signingTime ? format(new Date(signature.signingTime), "PPpp", { locale: dateLocale }) : "";
  const hasMetadata = signature.signatureReason || signature.signatureLocation || signature.signatureContactInfo;

  return (
    <Panel>
      <PanelHeader
        size="sm"
        title={signature.signerName || t("signing.sender.view.unidentified")}
        actions={isCertExpired && <Badge tone="danger">{t("signing.sender.view.certExpired")}</Badge>}
      />
      <div className="flex flex-col gap-4 px-5 py-4">
        {(signature.signerOrganization || signature.signingTime) && (
          <dl className={dlClass}>
            {signature.signerOrganization && <Field label={t("signing.sender.view.organization")}>{signature.signerOrganization}</Field>}
            {signature.signingTime && (
              <Field label={t("signing.sender.view.signedAt")}>
                {signedAtText}
              </Field>
            )}
          </dl>
        )}

        {hasCertificate && (
          <div className="flex flex-col gap-2 border-t border-de-border pt-4">
            <SectionTitle>{t("signing.sender.view.certInfo")}</SectionTitle>
            <dl className={dlClass}>
              {signature.certificateIssuer && (
                <Field label={t("signing.sender.view.issuer")}>
                  <span className="break-all">{signature.certificateIssuer}</span>
                </Field>
              )}
              {signature.certificateSerialNumber && (
                <Field label={t("signing.sender.view.serial")} mono>
                  {signature.certificateSerialNumber}
                </Field>
              )}
              {signature.certificateValidFrom && signature.certificateValidTo && (
                <Field label={t("signing.sender.view.validity")}>
                  {t("signing.sender.view.validityRange", {
                    from: format(new Date(signature.certificateValidFrom), "P", { locale: dateLocale }),
                    to: format(new Date(signature.certificateValidTo), "P", { locale: dateLocale }),
                  })}
                </Field>
              )}
            </dl>
          </div>
        )}

        {hasMetadata && (
          <div className="flex flex-col gap-2 border-t border-de-border pt-4">
            <SectionTitle>{t("signing.sender.view.metadata")}</SectionTitle>
            <dl className={dlClass}>
              {signature.signatureReason && <Field label={t("signing.sender.view.reason")}>{signature.signatureReason}</Field>}
              {signature.signatureLocation && <Field label={t("signing.sender.view.location")}>{signature.signatureLocation}</Field>}
              {signature.signatureContactInfo && <Field label={t("signing.sender.view.contact")}>{signature.signatureContactInfo}</Field>}
              {signature.signatureFieldName && (
                <Field label={t("signing.sender.view.fieldName")} mono>
                  {signature.signatureFieldName}
                </Field>
              )}
            </dl>
          </div>
        )}

        {signature.extractionError && (
          <InlineError>
            <strong className="font-semibold">{t("signing.sender.view.extractionError")}</strong> {signature.extractionError}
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
  const t = useTranslations();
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
          <DialogTitle className={dialogTitleClass}>{t("signing.sender.view.title", { number: versionNumber })}</DialogTitle>
          <DialogDescription>{t("signing.sender.view.description")}</DialogDescription>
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
              <PanelError title={t("signing.sender.view.loadErrorTitle")} onRetry={() => refetch()} retrying={isRefetching}>
                {t("signing.sender.view.loadErrorBody")}
              </PanelError>
            </Panel>
          )}

          {!isLoading && !isError && signatures.length === 0 && (
            <Panel>
              <PanelEmpty icon={<ShieldCheck strokeWidth={1.75} />} title={t("signing.sender.view.emptyTitle")}>
                {t("signing.sender.view.emptyBody")}
              </PanelEmpty>
            </Panel>
          )}

          {!isLoading && !isError && signatures.length > 0 && (
            <>
              <p className="m-0 text-[13px] text-de-ink-muted">
                {t("signing.sender.view.found", { count: signatures.length })}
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
