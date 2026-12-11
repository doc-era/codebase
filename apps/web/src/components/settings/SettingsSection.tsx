import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Section header used by every settings page: title, one-line purpose, main action. */
export function SettingsHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 font-de-sans">
      <div className="min-w-0">
        <h2 className="m-0 font-de-display text-xl leading-7 font-semibold text-de-ink">{title}</h2>
        {description && <p className="m-0 mt-1 max-w-[62ch] text-sm leading-5 text-de-ink-muted">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** Label + hint on the left, control on the right; stacks on narrow screens. */
export function FormRow({
  label,
  htmlFor,
  hint,
  optional,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  optional?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const t = useTranslations();
  return (
    <div
      className={cn(
        "grid gap-x-8 gap-y-2 border-t border-de-border px-6 py-5 first:border-t-0 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]",
        className
      )}
    >
      <div>
        <label htmlFor={htmlFor} className="text-sm leading-5 font-medium text-de-ink">
          {label}
          {optional && <span className="font-normal text-de-ink-subtle"> {t("org.settingsNav.optional")}</span>}
        </label>
        {hint && <p className="m-0 mt-0.5 text-[13px] leading-[18px] text-de-ink-muted">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Text input in the Doc Era style. */
export const deInputClass =
  "h-9 w-full max-w-[420px] rounded-de-md border border-de-border-strong bg-de-surface px-3 text-sm text-de-ink placeholder:text-de-ink-subtle transition-colors hover:border-de-ink-muted focus:border-de-focus-ring focus:outline-2 focus:outline-offset-0 focus:outline-de-focus-ring aria-[invalid=true]:border-de-danger disabled:cursor-not-allowed disabled:bg-de-surface-sunken disabled:text-de-ink-muted";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="m-0 mt-1.5 text-xs leading-4 font-medium text-de-danger">
      {message}
    </p>
  );
}

/** Bordered settings panel hosting a table or list (e.g. members, invitations). */
export function SettingsPanel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 font-de-sans overflow-hidden rounded-de-lg border border-de-border bg-de-surface", className)}>
      {children}
    </div>
  );
}
