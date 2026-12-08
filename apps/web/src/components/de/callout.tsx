/**
 * Doc Era callout: a short tinted notice inside a panel or between panels
 * (trial ending, usage near the limit, a step the user still has to take).
 * Same shape as the auth notices; use PanelError / InlineError for load failures.
 */
import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export type CalloutTone = "neutral" | "info" | "success" | "warning" | "danger";

const CALLOUT_TONES: Record<CalloutTone, { box: string; icon: string; Icon: typeof Info }> = {
  neutral: { box: "bg-de-surface-sunken", icon: "text-de-ink-muted", Icon: Info },
  info: { box: "bg-de-brand-soft", icon: "text-de-brand-ink", Icon: Info },
  success: { box: "bg-de-success-soft", icon: "text-de-success", Icon: CircleCheck },
  warning: { box: "bg-de-warning-soft", icon: "text-de-warning", Icon: TriangleAlert },
  danger: { box: "bg-de-danger-soft", icon: "text-de-danger", Icon: CircleAlert },
};

export function Callout({
  tone = "neutral",
  title,
  icon,
  actions,
  className,
  children,
}: {
  tone?: CalloutTone;
  title?: ReactNode;
  /** Replaces the tone's default icon. */
  icon?: ReactNode;
  /** Buttons or links shown under the text. */
  actions?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  const t = CALLOUT_TONES[tone];
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex gap-3 rounded-de-md px-4 py-3 font-de-sans text-[13px] leading-[18px] text-de-ink",
        t.box,
        className
      )}
    >
      <span className={cn("mt-px shrink-0 [&_svg]:size-4", t.icon)} aria-hidden="true">
        {icon ?? <t.Icon strokeWidth={1.75} />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title && <p className="m-0 text-sm leading-5 font-semibold">{title}</p>}
        {children && <div className="text-de-ink-muted [&_strong]:font-semibold [&_strong]:text-de-ink">{children}</div>}
        {actions && <div className="mt-1.5 flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
