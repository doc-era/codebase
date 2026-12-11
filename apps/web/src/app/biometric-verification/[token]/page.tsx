"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { XCircle } from "lucide-react";
import { BiometricVerificationFlow } from "@/components/biometric-verification/BiometricVerificationFlow";
import { StepFrame } from "@/components/biometric-verification/StepFrame";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";
import { PublicShell } from "@/components/public/PublicShell";

/** Tokens are 64-char hex; anything else can't be a valid link. */
function tokenError(token: string | undefined): MessageKey | null {
  if (!token) return "signing.biometric.page.incomplete";
  if (!/^[a-f0-9]{64}$/i.test(token)) return "signing.biometric.page.invalid";
  return null;
}

export default function BiometricVerificationPage() {
  const t = useTranslations();
  const params = useParams();
  const token = params?.token as string | undefined;
  const error = tokenError(token);

  return (
    <PublicShell label={t("signing.biometric.shell")} actions={<PublicLanguageSwitcher />} width="wide">
      {error || !token ? (
        <StepFrame title={t("signing.biometric.page.title")}>
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 size-5 shrink-0 text-de-danger" strokeWidth={1.75} aria-hidden="true" />
            <p className="m-0 text-de-ink-muted">
              {t("signing.biometric.page.hint", { error: error ? t(error) : "" })}
            </p>
          </div>
        </StepFrame>
      ) : (
        <BiometricVerificationFlow token={token} />
      )}
    </PublicShell>
  );
}
