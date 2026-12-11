"use client";

import { useTranslations } from "next-intl";
import { CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { StepFrame } from "./StepFrame";

interface VerificationResultProps {
  result: {
    success: boolean;
    isMatch: boolean | null;
    similarityScore: number | null;
    verificationId: string;
  };
  inModal?: boolean;
}

export function VerificationResult({ result, inModal = false }: VerificationResultProps) {
  const t = useTranslations();
  const { isMatch, similarityScore } = result;
  const Icon = isMatch ? CheckCircle2 : XCircle;

  return (
    <StepFrame inModal={inModal} title={isMatch ? t("signing.biometric.result.successTitle") : t("signing.biometric.result.failTitle")}>
      <div className="flex flex-col items-center gap-4 text-center">
        <span
          className={cn(
            "grid size-14 place-items-center rounded-full",
            isMatch ? "bg-de-success-soft text-de-success" : "bg-de-danger-soft text-de-danger"
          )}
        >
          <Icon className="size-7" strokeWidth={1.75} aria-hidden="true" />
        </span>

        {isMatch ? (
          <p className="m-0 max-w-[40ch] text-de-ink-muted">
            {t("signing.biometric.result.successText")}
          </p>
        ) : (
          <p className="m-0 max-w-[44ch] text-de-ink-muted">
            {t("signing.biometric.result.failText")}
          </p>
        )}

        {isMatch && similarityScore !== null && (
          <p className="m-0 text-xs text-de-ink-subtle tabular-nums">
            {t("signing.biometric.result.similarity", { score: similarityScore.toFixed(1) })}
          </p>
        )}
      </div>
    </StepFrame>
  );
}
