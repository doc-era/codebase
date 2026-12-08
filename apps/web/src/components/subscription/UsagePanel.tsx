import type { ReactNode } from "react";
import { Meter, Panel, PanelHeader } from "@/components/de";
import { cn } from "@/lib/utils";

/** Panel shell shared by the usage panels (storage, processed pages). */
export function UsagePanel({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Panel aria-labelledby={id}>
      <PanelHeader size="sm" titleId={id} title={title} description={description} />
      <div className="flex flex-col gap-4 px-5 py-5">{children}</div>
    </Panel>
  );
}

/** "x of y included" line + meter, coloured when near or over the limit. */
export function UsageMeter({
  label,
  summary,
  percentage,
  isNearLimit,
  isOverLimit,
}: {
  label: string;
  summary: ReactNode;
  percentage: number;
  isNearLimit: boolean;
  isOverLimit: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3 text-[13px] leading-[18px]">
        <span className="text-de-ink-muted tabular-nums">{summary}</span>
        <span className="font-de-mono text-xs font-medium text-de-ink tabular-nums">{percentage.toFixed(0)}%</span>
      </div>
      <Meter
        value={Math.min(percentage, 100)}
        label={label}
        barClassName={cn(isOverLimit ? "bg-de-danger" : isNearLimit ? "bg-de-warning" : undefined)}
      />
    </div>
  );
}

/** Sunken box listing how usage is billed. */
export function PricingNotes({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-de-md bg-de-surface-sunken px-3.5 py-3 text-xs leading-4">
      <p className="m-0 font-medium text-de-ink">{title}</p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-de-ink-muted">{children}</ul>
    </div>
  );
}

export function PricingNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <li className={cn("flex gap-2", className)}>
      <span aria-hidden="true">•</span>
      <span>{children}</span>
    </li>
  );
}
