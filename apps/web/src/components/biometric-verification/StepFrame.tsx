"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export const VERIFICATION_STEPS = [
  "signing.biometric.steps.document",
  "signing.biometric.steps.selfie",
  "signing.biometric.steps.review",
] as const satisfies readonly MessageKey[];

/** 1-based position in VERIFICATION_STEPS; omit for screens outside the steps. */
export function StepFrame({
  step,
  title,
  description,
  inModal,
  wide,
  children,
}: {
  step?: number;
  title: string;
  description?: ReactNode;
  inModal?: boolean;
  wide?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations();
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-5 font-de-sans text-sm text-de-ink",
        inModal ? "p-4" : wide ? "max-w-[640px]" : "max-w-[480px]"
      )}
    >
      {step !== undefined && (
        <ol aria-label={t("signing.biometric.steps.label")} className="m-0 flex list-none items-center gap-2 p-0">
          {VERIFICATION_STEPS.map((label, i) => {
            const n = i + 1;
            const done = n < step;
            const current = n === step;
            return (
              <li key={label} className="flex min-w-0 flex-1 items-center gap-2" aria-current={current ? "step" : undefined}>
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
                    done && "bg-de-brand text-de-on-brand",
                    current && "border-2 border-de-brand text-de-brand-ink",
                    !done && !current && "border border-de-border-strong text-de-ink-subtle"
                  )}
                >
                  {done ? <Check className="size-3.5" strokeWidth={2.5} aria-label={t("signing.biometric.steps.done")} /> : n}
                </span>
                <span
                  className={cn(
                    "truncate text-xs font-medium",
                    current ? "text-de-ink" : "text-de-ink-subtle",
                    !current && "max-[380px]:sr-only"
                  )}
                >
                  {t(label)}
                </span>
                {n < VERIFICATION_STEPS.length && (
                  <span aria-hidden="true" className={cn("h-px flex-1", done ? "bg-de-brand" : "bg-de-border")} />
                )}
              </li>
            );
          })}
        </ol>
      )}

      <section
        className={cn(
          "flex flex-col gap-5",
          !inModal && "rounded-de-lg border border-de-border bg-de-surface p-5 shadow-de-sm sm:p-6"
        )}
      >
        <header className="flex flex-col gap-1.5">
          <h1 className="m-0 font-de-display text-xl leading-7 font-semibold text-de-ink">{title}</h1>
          {description && <p className="m-0 text-de-ink-muted">{description}</p>}
        </header>
        {children}
      </section>
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "danger"; children: ReactNode }) {
  return (
    <div
      role={tone === "danger" ? "alert" : undefined}
      className={cn(
        "rounded-de-md px-3.5 py-2.5 text-[13px] leading-5",
        tone === "danger" ? "bg-de-danger-soft text-de-danger" : "bg-de-surface-sunken text-de-ink-muted"
      )}
    >
      {children}
    </div>
  );
}
