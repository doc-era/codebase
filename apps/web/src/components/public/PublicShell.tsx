"use client";

import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { DocEraLogo } from "@/components/auth/DocEraLogo";

/**
 * Frame for pages people reach from an email without signing in (signing,
 * downloading, invitations, validation, identity check): logo bar, then a
 * centered column.
 */
export function PublicShell({
  label,
  actions,
  width = "narrow",
  children,
}: {
  /** What this page is, shown at the right of the top bar. */
  label: string;
  /** Extra controls next to the label (e.g. the language switcher). */
  actions?: ReactNode;
  width?: "narrow" | "wide" | "full";
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-de-canvas font-de-sans text-sm text-de-ink">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-de-border bg-de-surface px-4 py-3 sm:px-6">
        <DocEraLogo />
        <div className="flex items-center gap-3">
          {actions}
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-de-ink-muted">
            <ShieldCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
            {label}
          </span>
        </div>
      </header>
      <main
        className={cn(
          "mx-auto flex w-full flex-1 flex-col gap-5 px-4 py-6 sm:py-10",
          width === "narrow" && "max-w-[520px]",
          width === "wide" && "max-w-[680px]",
          width === "full" && "max-w-[1280px]"
        )}
      >
        {children}
      </main>
    </div>
  );
}

/** A Doc Era panel with a title, for the public pages. */
export function PublicCard({
  title,
  description,
  icon,
  tone = "neutral",
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  tone?: "neutral" | "success" | "danger";
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-5 rounded-de-lg border border-de-border bg-de-surface p-5 shadow-de-sm sm:p-6",
        className
      )}
    >
      <header className="flex items-start gap-3">
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-de-md [&_svg]:size-5",
              tone === "success" && "bg-de-success-soft text-de-success",
              tone === "danger" && "bg-de-danger-soft text-de-danger",
              tone === "neutral" && "bg-de-brand-soft text-de-brand-ink"
            )}
          >
            {icon}
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 font-de-display text-xl leading-7 font-semibold text-de-ink">{title}</h1>
          {description && <div className="m-0 text-de-ink-muted">{description}</div>}
        </div>
      </header>
      {children}
    </section>
  );
}

/** Label / value rows. */
export function FactList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="m-0 grid grid-cols-[minmax(0,130px)_1fr] gap-x-4 gap-y-2.5 rounded-de-md bg-de-surface-sunken px-4 py-3">
      {items.map((i) => (
        <div key={i.label} className="contents">
          <dt className="text-de-ink-muted">{i.label}</dt>
          <dd className="m-0 min-w-0 font-medium break-words">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export const publicInputClass =
  "h-10 w-full rounded-de-md border border-de-border-strong bg-de-surface px-3 text-[15px] text-de-ink placeholder:text-de-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring disabled:opacity-60";
