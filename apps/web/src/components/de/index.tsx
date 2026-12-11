/**
 * Doc Era design system primitives (new UI).
 * Mirrors the "Doc Era" design system artifact: Panel, Badge, Button styles,
 * Meter and EmptyState. Colours come from the `de-*` tokens in globals.css.
 */
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { CircleAlert, Lock } from "lucide-react";
import { isAxiosError } from "axios";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/* ---------- Button ---------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const BUTTON_BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap border border-transparent font-de-sans font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-de-brand text-de-on-brand shadow-de-sm hover:bg-de-brand-hover",
  secondary:
    "border-de-border-strong bg-de-surface text-de-ink shadow-de-sm hover:bg-de-surface-hover",
  ghost: "bg-transparent text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink",
  danger: "bg-de-danger text-de-on-danger hover:opacity-90",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 rounded-de-sm px-2.5 text-[13px]",
  md: "h-9 rounded-de-md px-3.5 text-sm",
  lg: "h-11 rounded-de-md px-[18px] text-[15px]",
};

export function buttonClass({
  variant = "secondary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(BUTTON_BASE, BUTTON_VARIANTS[variant], BUTTON_SIZES[size], className);
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentPropsWithoutRef<"button"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />;
}

/* ---------- Panel ---------- */

export function Panel({ className, ...props }: ComponentPropsWithoutRef<"section">) {
  return (
    <section
      className={cn(
        "min-w-0 overflow-hidden rounded-de-lg border border-de-border bg-de-surface font-de-sans text-sm text-de-ink",
        className
      )}
      {...props}
    />
  );
}

export function PanelHeader({
  title,
  titleId,
  description,
  actions,
  size = "md",
  className,
}: {
  title: ReactNode;
  titleId?: string;
  description?: ReactNode;
  actions?: ReactNode;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-b border-de-border",
        size === "sm" ? "px-5 py-4" : "px-6 py-4",
        className
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2
          id={titleId}
          className={cn(
            "m-0 font-de-display font-semibold text-de-ink",
            size === "sm" ? "text-base leading-6" : "text-lg leading-[26px]"
          )}
        >
          {title}
        </h2>
        {description && <p className="m-0 text-[13px] leading-[18px] text-de-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Badge ---------- */

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: "bg-de-surface-sunken text-de-ink-muted",
  info: "bg-de-brand-soft text-de-brand-ink",
  success: "bg-de-success-soft text-de-success",
  warning: "bg-de-warning-soft text-de-warning",
  danger: "bg-de-danger-soft text-de-danger",
};

export function Badge({
  tone = "neutral",
  dot = true,
  className,
  children,
}: {
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-de-sm px-2 text-xs leading-4 font-medium whitespace-nowrap",
        BADGE_TONES[tone],
        className
      )}
    >
      {dot && <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/* ---------- Meter ---------- */

export function Meter({
  value,
  label,
  className,
  barClassName,
}: {
  value: number;
  label: string;
  className?: string;
  barClassName?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("h-1.5 overflow-hidden rounded-full bg-de-surface-sunken", className)}
    >
      <span className={cn("block h-full rounded-full bg-de-brand", barClassName)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ---------- Avatar ---------- */

export function Avatar({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-full bg-de-brand-soft text-[11px] font-semibold text-de-brand-ink",
        className
      )}
    >
      {initials}
    </span>
  );
}

/* ---------- Empty state (inside a panel) ---------- */

export function PanelEmpty({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
  /** Optional call to action (usually a small button) shown under the text. */
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink [&_svg]:size-5">
        {icon}
      </span>
      <p className="m-0 font-de-display text-[15px] leading-[22px] font-semibold text-de-ink">{title}</p>
      {children && <p className="m-0 max-w-[38ch] text-[13px] leading-[18px] text-de-ink-muted">{children}</p>}
      {action && <div className="mt-2 empty:hidden">{action}</div>}
    </div>
  );
}

/* ---------- Error state (inside a panel) ---------- */

const isForbiddenError = (error: unknown) => isAxiosError(error) && error.response?.status === 403;

/**
 * Shown in place of a panel's content when its query failed, so a failure
 * never looks like an empty list. `onRetry` is usually the query's `refetch`.
 */
export function PanelError({
  title,
  children,
  onRetry,
  retrying = false,
  className,
  error,
}: {
  title?: string;
  children?: ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
  /** The query's error. A 403 gets a "no permission" message and no retry button, since retrying can't help. */
  error?: unknown;
}) {
  const t = useTranslations();
  if (title === undefined) title = t("common.ui.loadError.title");
  if (children === undefined) children = t("common.ui.loadError.hint");
  if (isForbiddenError(error)) {
    return (
      <div role="alert" className={cn("flex flex-col items-center gap-2 px-6 py-10 text-center font-de-sans", className)}>
        <span className="grid size-10 place-items-center rounded-de-lg bg-de-surface-sunken text-de-ink-muted [&_svg]:size-5">
          <Lock strokeWidth={1.75} aria-hidden="true" />
        </span>
        <p className="m-0 font-de-display text-[15px] leading-[22px] font-semibold text-de-ink">{t("common.ui.noAccess.title")}</p>
        <p className="m-0 max-w-[38ch] text-[13px] leading-[18px] text-de-ink-muted">
          {t("common.ui.noAccess.hint")}
        </p>
      </div>
    );
  }

  return (
    <div role="alert" className={cn("flex flex-col items-center gap-2 px-6 py-10 text-center font-de-sans", className)}>
      <span className="grid size-10 place-items-center rounded-de-lg bg-de-danger-soft text-de-danger [&_svg]:size-5">
        <CircleAlert strokeWidth={1.75} aria-hidden="true" />
      </span>
      <p className="m-0 font-de-display text-[15px] leading-[22px] font-semibold text-de-ink">{title}</p>
      {children && <p className="m-0 max-w-[38ch] text-[13px] leading-[18px] text-de-ink-muted">{children}</p>}
      {onRetry && (
        <Button size="sm" className="mt-2" onClick={() => onRetry()} disabled={retrying}>
          {retrying ? t("common.ui.retrying") : t("common.ui.retry")}
        </Button>
      )}
    </div>
  );
}

/**
 * Compact one-line error for small spaces (dialog sections, selects, sheets).
 * Use PanelError when a whole panel or list failed to load.
 */
export function InlineError({
  children,
  onRetry,
  retrying = false,
  className,
}: {
  children?: ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
  className?: string;
}) {
  const t = useTranslations();
  return (
    <div
      role="alert"
      className={cn(
        "flex items-center gap-2 rounded-de-md bg-de-danger-soft px-3 py-2 font-de-sans text-[13px] leading-[18px] text-de-danger",
        className
      )}
    >
      <CircleAlert className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span className="min-w-0 flex-1">{children === undefined ? t("common.ui.loadError.inline") : children}</span>
      {onRetry && (
        <button
          type="button"
          onClick={() => onRetry()}
          disabled={retrying}
          className="shrink-0 rounded-de-sm font-medium underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring disabled:cursor-not-allowed disabled:opacity-45"
        >
          {retrying ? t("common.ui.retrying") : t("common.ui.retry")}
        </button>
      )}
    </div>
  );
}

/* ---------- Skeleton row ---------- */

export function SkeletonLine({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded-de-sm bg-de-surface-sunken", className)} />;
}

/* ---------- Panel sections (side panels) ---------- */

export { PanelSection, SectionAction, SectionTitle } from "./section";

export { Callout, type CalloutTone } from "./callout";
