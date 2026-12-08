/**
 * Pieces shared by the admin detail pages (administrator, permission set),
 * built on the Doc Era primitives.
 */
import type { ReactNode } from "react";

/** Underlined section tabs (Radix Tabs), same look as the Assinaturas section nav. */
export const sectionTabsListClass =
  "h-auto w-full justify-start gap-6 rounded-none border-b border-de-border bg-transparent p-0 font-de-sans";
export const sectionTabClass =
  "relative h-auto flex-none rounded-none border-0 bg-transparent px-0 pt-1 pb-3 text-sm font-medium text-de-ink-muted shadow-none hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring data-[state=active]:bg-transparent data-[state=active]:text-de-ink data-[state=active]:shadow-none data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:-bottom-px data-[state=active]:after:h-0.5 data-[state=active]:after:rounded-t-sm data-[state=active]:after:bg-de-brand dark:data-[state=active]:bg-transparent dark:data-[state=active]:text-de-ink";

/** Read-only "label: value" row inside a panel. */
export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-8 gap-y-1 border-t border-de-border px-6 py-4 first:border-t-0 md:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
      <dt className="text-[13px] leading-[18px] font-medium text-de-ink-muted">{label}</dt>
      <dd className="m-0 min-w-0 break-words text-de-ink">{children}</dd>
    </div>
  );
}
