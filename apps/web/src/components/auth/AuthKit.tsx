"use client";

import { forwardRef, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info, Loader2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthBrandPanel } from "./AuthBrandPanel";
import { DocEraLogo } from "./DocEraLogo";

/*
 * Building blocks shared by the sign-in and account pages, so they all follow
 * the login page: form column on the left, brand panel on the right (lg+).
 */

// Doc Era TextField, lg size (44px) on auth screens.
export const authInputClass =
  "h-11 w-full rounded-de-md border border-de-border-strong bg-de-surface px-3 text-sm text-de-ink placeholder:text-de-ink-subtle transition-colors hover:border-de-ink-muted focus:border-de-focus-ring focus:outline-2 focus:outline-offset-0 focus:outline-de-focus-ring aria-[invalid=true]:border-de-danger disabled:cursor-not-allowed disabled:bg-de-surface-sunken disabled:text-de-ink-muted";

export const authLinkClass =
  "font-medium text-de-brand-ink underline-offset-2 hover:underline focus-visible:rounded-de-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring";

export const authPrimaryClass =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-de-md bg-de-brand px-[18px] text-[15px] font-medium text-de-on-brand shadow-de-sm transition-colors hover:bg-de-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring disabled:cursor-not-allowed disabled:opacity-60";

export const authSecondaryClass =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-de-md border border-de-border-strong bg-de-surface px-[18px] text-[15px] font-medium text-de-ink shadow-de-sm transition-colors hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring";

/** The message the API sent, or a plain fallback (never Axios' English text). */
export function apiErrorMessage(error: unknown, fallback: string) {
  const msg = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  if (Array.isArray(msg)) return msg[0] ?? fallback;
  return msg || fallback;
}

/** Page frame: logo, a centered column for `children`, footer, brand panel. */
export function AuthPage({ children }: { children: ReactNode }) {
  const t = useTranslations();
  return (
    <>
      <main className="flex min-h-dvh min-w-0 flex-col gap-8 bg-de-surface px-6 py-10 font-de-sans text-sm text-de-ink sm:px-[clamp(24px,5vw,72px)]">
        <DocEraLogo className="self-start" />
        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-[400px] flex-col gap-6">{children}</div>
        </div>
        <footer className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-de-ink-subtle">
          <span>{`© ${new Date().getFullYear()} Doc Era`}</span>
          <Link href="/terms" className="text-de-ink-muted hover:underline">
            {t("auth.kit.terms")}
          </Link>
          <Link href="/privacy" className="text-de-ink-muted hover:underline">
            {t("auth.kit.privacy")}
          </Link>
        </footer>
      </main>
      <AuthBrandPanel />
    </>
  );
}

export function AuthHeading({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="m-0 font-de-display text-[32px] leading-10 font-semibold tracking-[-0.01em] text-de-ink">{title}</h1>
      {children && <p className="m-0 text-base leading-6 text-de-ink-muted">{children}</p>}
    </div>
  );
}

const NOTICE = {
  danger: { box: "bg-de-danger-soft", icon: AlertCircle, iconClass: "text-de-danger" },
  success: { box: "bg-de-success-soft", icon: CheckCircle2, iconClass: "text-de-success" },
  warning: { box: "bg-de-warning-soft", icon: AlertCircle, iconClass: "text-de-warning" },
  info: { box: "bg-de-surface-sunken", icon: Info, iconClass: "text-de-ink-muted" },
  failed: { box: "bg-de-danger-soft", icon: XCircle, iconClass: "text-de-danger" },
} as const;

export function AuthNotice({
  tone,
  title,
  children,
}: {
  tone: keyof typeof NOTICE;
  title?: ReactNode;
  children?: ReactNode;
}) {
  const n = NOTICE[tone];
  const Icon = n.icon;
  return (
    <div
      role={tone === "danger" || tone === "failed" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-de-md px-4 py-3 text-sm text-de-ink", n.box)}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", n.iconClass)} strokeWidth={1.75} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <strong className="block font-semibold">{title}</strong>}
        {children}
      </div>
    </div>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="m-0 flex items-center gap-1.5 text-xs font-medium text-de-danger">
      <AlertCircle className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      {message}
    </p>
  );
}

type FieldProps = ComponentPropsWithoutRef<"input"> & { label: string; error?: string; hint?: ReactNode };

/** Labeled input with error message, wired for react-hook-form's register(). */
export const AuthField = forwardRef<HTMLInputElement, FieldProps>(function AuthField(
  { label, error, hint, id, className, ...props },
  ref
) {
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] leading-[18px] font-medium text-de-ink">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={cn(authInputClass, className)}
        {...props}
      />
      {hint && !error && <p className="m-0 text-xs text-de-ink-subtle">{hint}</p>}
      <FieldError id={errorId} message={error} />
    </div>
  );
});

/** Password input with a show/hide toggle. */
export const AuthPasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, "type">>(function AuthPasswordField(
  { label, error, hint, id, ...props },
  ref
) {
  const t = useTranslations();
  const [show, setShow] = useState(false);
  const errorId = `${id}-error`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] leading-[18px] font-medium text-de-ink">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={show ? "text" : "password"}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={cn(authInputClass, "pr-11")}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? t("auth.kit.hidePassword") : t("auth.kit.showPassword")}
          aria-pressed={show}
          className="absolute top-2 right-2 grid size-7 place-items-center rounded-de-sm text-de-ink-muted transition-colors hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-de-focus-ring"
        >
          {show ? (
            <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>
      {hint && !error && <p className="m-0 text-xs text-de-ink-subtle">{hint}</p>}
      <FieldError id={errorId} message={error} />
    </div>
  );
});

export function AuthSubmit({ pending, pendingLabel, children }: { pending: boolean; pendingLabel: string; children: ReactNode }) {
  return (
    <button type="submit" disabled={pending} className={authPrimaryClass}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          {pendingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
