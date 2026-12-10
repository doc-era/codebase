"use client";

import { Check, Copy, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { FactList, PublicCard } from "@/components/public/PublicShell";
import type { SignedDocumentValidation } from "@/types/validation";

const AUTH_METHOD: Record<string, string> = {
  email_password: "Código por e-mail",
  certificate: "Certificado digital",
  external_email_code: "Código por e-mail",
  portal_session: "Sessão do portal do cliente",
};

export function ValidationResult({ result }: { result: SignedDocumentValidation }) {
  const copyHash = () => {
    navigator.clipboard.writeText(result.visualDocumentHash);
    toast.success("Código do documento copiado");
  };

  return (
    <PublicCard
      tone="success"
      icon={<ShieldCheck strokeWidth={1.75} />}
      title="Documento autêntico"
      description="Este documento foi assinado pelo Doc Era e não foi alterado depois da assinatura."
    >
      <FactList
        items={[
          { label: "Documento", value: result.documentName },
          ...(result.organizationName ? [{ label: "Organização", value: result.organizationName }] : []),
          { label: "Assinado em", value: format(new Date(result.signedDate), "dd/MM/yyyy 'às' HH:mm") },
        ]}
      />

      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] text-de-ink-muted">Código de verificação (SHA-256)</span>
        <div className="flex items-start gap-2">
          <code className="min-w-0 flex-1 rounded-de-sm bg-de-surface-sunken px-2.5 py-2 font-de-mono text-xs break-all text-de-ink">
            {result.visualDocumentHash}
          </code>
          <button
            type="button"
            onClick={copyHash}
            aria-label="Copiar código"
            title="Copiar código"
            className="grid size-9 shrink-0 place-items-center rounded-de-sm border border-de-border-strong text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
          >
            <Copy className="size-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
          Assinaturas · {result.signaturesCount}
        </h2>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {result.signatures.map((s, i) => (
            <li key={i} className="flex items-start gap-3 rounded-de-md border border-de-border px-3.5 py-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-de-success-soft text-de-success" aria-hidden="true">
                <Check className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="m-0 font-medium">{s.signerName}</p>
                <p className="m-0 text-xs text-de-ink-muted">
                  {format(new Date(s.signingDate), "dd/MM/yyyy 'às' HH:mm")} ·{" "}
                  {AUTH_METHOD[s.authenticationMethod] ?? s.authenticationMethod}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </PublicCard>
  );
}
