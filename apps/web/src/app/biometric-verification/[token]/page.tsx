"use client";

import { useParams } from "next/navigation";
import { ShieldCheck, XCircle } from "lucide-react";
import { BiometricVerificationFlow } from "@/components/biometric-verification/BiometricVerificationFlow";
import { StepFrame } from "@/components/biometric-verification/StepFrame";
import { DocEraLogo } from "@/components/auth/DocEraLogo";

/** Tokens are 64-char hex; anything else can't be a valid link. */
function tokenError(token: string | undefined) {
  if (!token) return "Este link de verificação está incompleto.";
  if (!/^[a-f0-9]{64}$/i.test(token)) return "Este link de verificação não é válido. Confira se ele foi copiado inteiro.";
  return null;
}

export default function BiometricVerificationPage() {
  const params = useParams();
  const token = params?.token as string | undefined;
  const error = tokenError(token);

  return (
    <div className="flex min-h-dvh flex-col bg-de-canvas font-de-sans text-de-ink">
      <header className="flex items-center justify-between gap-4 border-b border-de-border bg-de-surface px-4 py-3 sm:px-6">
        <DocEraLogo />
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-de-ink-muted">
          <ShieldCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
          Verificação de identidade
        </span>
      </header>

      <main className="flex flex-1 flex-col px-4 py-6 sm:py-10">
        {error || !token ? (
          <StepFrame title="Link inválido">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 size-5 shrink-0 text-de-danger" strokeWidth={1.75} aria-hidden="true" />
              <p className="m-0 text-de-ink-muted">
                {error} Volte à tela onde estava assinando e gere uma nova verificação.
              </p>
            </div>
          </StepFrame>
        ) : (
          <BiometricVerificationFlow token={token} />
        )}
      </main>
    </div>
  );
}
