"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { KeyRound, Loader2, Trash2 } from "lucide-react";
import { UserCertificate, CertificateType } from "@/types/certificate";
import { Badge, Panel } from "@/components/de";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDeleteCertificateMutation } from "@/hooks/api/certificates/use-delete-certificate.mutation";

const TYPE_LABEL: Record<string, string> = {
  [CertificateType.A1]: "A1",
  [CertificateType.A3]: "A3",
};

function Field({ label, children, wide, mono }: { label: string; children: React.ReactNode; wide?: boolean; mono?: boolean }) {
  return (
    <div className={wide ? "col-span-full" : undefined}>
      <dt className="text-de-ink-muted">{label}</dt>
      <dd className={`m-0 mt-0.5 break-all ${mono ? "font-de-mono text-xs" : ""}`}>{children}</dd>
    </div>
  );
}

export function CertificateCard({ certificate }: { certificate: UserCertificate }) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteMutation = useDeleteCertificateMutation();

  const validUntil = new Date(certificate.validUntil);
  const daysLeft = Math.ceil((validUntil.getTime() - Date.now()) / 86_400_000);
  const expired = !certificate.isValid;
  const expiringSoon = !expired && daysLeft > 0 && daysLeft <= 30;

  const kind = [certificate.metadata?.documentType, TYPE_LABEL[certificate.certificateType]].filter(Boolean).join(" ");
  const taxId = certificate.metadata?.cpf || certificate.metadata?.cnpj;

  return (
    <>
      <Panel aria-label={certificate.name}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-de-border px-6 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-brand-soft text-de-brand-ink" aria-hidden="true">
              <KeyRound className="size-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <h3 className="m-0 font-de-display text-base leading-6 font-semibold break-words">{certificate.name}</h3>
              <p className="m-0 truncate text-[13px] text-de-ink-muted" title={certificate.subjectName}>
                {certificate.subjectName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {expired ? (
              <Badge tone="danger">{t("org.certificates.expired")}</Badge>
            ) : expiringSoon ? (
              <Badge tone="warning">{t("org.certificates.expiresIn", { count: daysLeft })}</Badge>
            ) : (
              <Badge tone="success">{t("org.certificates.valid")}</Badge>
            )}
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={deleteMutation.isPending}
              aria-label={t("org.certificates.deleteAria", { name: certificate.name })}
              className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-danger-soft hover:text-de-danger focus-visible:outline-2 focus-visible:outline-de-focus-ring disabled:opacity-45"
            >
              <Trash2 className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
        <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-x-6 gap-y-3.5 px-6 py-4 text-[13px] leading-[18px]">
          {kind && <Field label={t("org.certificates.fields.type")}>{kind}</Field>}
          <Field label={t("org.certificates.fields.issuer")}>{certificate.issuerName}</Field>
          <Field label={t("org.certificates.fields.validFrom")}>
            <span className="tabular-nums">{format(new Date(certificate.validFrom), "P", { locale: dateLocale })}</span>
          </Field>
          <Field label={t("org.certificates.fields.validUntil")}>
            <span className="tabular-nums">{format(validUntil, "P", { locale: dateLocale })}</span>
          </Field>
          {taxId && (
            <Field label={certificate.metadata?.cpf ? t("org.certificates.fields.cpf") : t("org.certificates.fields.cnpj")} mono>
              {String(taxId)}
            </Field>
          )}
          <Field label={t("org.certificates.fields.serial")} wide mono>
            {certificate.serialNumber}
          </Field>
        </dl>
      </Panel>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("org.certificates.delete.title", { name: certificate.name })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("org.certificates.delete.body")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("org.certificates.delete.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                await deleteMutation.mutateAsync(certificate.id);
                setConfirmOpen(false);
              }}
              className="bg-de-danger text-de-on-danger hover:bg-de-danger/90"
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("org.certificates.delete.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
