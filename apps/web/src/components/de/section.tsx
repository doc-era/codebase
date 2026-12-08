"use client";

/**
 * Sections stacked inside a side panel (e.g. the document panel): a hairline
 * between them, an uppercase eyebrow title and an optional action on the right.
 * With `collapsibleId` the title toggles the content and the choice is kept
 * per browser.
 */
import { useEffect, useId, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { readPref, writePref } from "@/lib/local-prefs";
import { cn } from "@/lib/utils";

const TITLE_CLASS = "m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase";

export function SectionTitle({
  children,
  action,
  id,
}: {
  children: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 id={id} className={TITLE_CLASS}>
        {children}
      </h3>
      {action}
    </div>
  );
}

/** Text-style action for a section header ("Gerenciar", "Adicionar"). */
export function SectionAction({ className, type = "button", ...props }: ComponentPropsWithoutRef<"button">) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center gap-1 rounded-de-xs text-[13px] font-medium text-de-brand-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:size-3.5",
        className
      )}
      {...props}
    />
  );
}

export function PanelSection({
  title,
  count,
  action,
  collapsibleId,
  defaultOpen = true,
  flush = false,
  className,
  children,
}: {
  title: ReactNode;
  count?: number;
  action?: ReactNode;
  /** Makes the section collapsible and remembers its state under this key. */
  collapsibleId?: string;
  defaultOpen?: boolean;
  /** Content runs edge to edge (a list with its own row padding). */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const contentId = useId();
  const [open, setOpen] = useState(() => {
    if (!collapsibleId) return true;
    const saved = readPref(`collapsible-card-${collapsibleId}`);
    return saved !== null ? saved === "true" : defaultOpen;
  });

  useEffect(() => {
    if (collapsibleId) writePref(`collapsible-card-${collapsibleId}`, String(open));
  }, [collapsibleId, open]);

  const countNode = count !== undefined && (
    <span className="font-de-mono text-xs font-normal tracking-normal text-de-ink-subtle">{count}</span>
  );

  return (
    <section
      className={cn(
        "flex flex-col gap-2.5 border-t border-de-border first:border-t-0",
        flush ? "pt-4" : "px-5 py-4",
        className
      )}
    >
      <div className={cn("flex min-h-6 items-center justify-between gap-2", flush && "px-5")}>
        {collapsibleId ? (
          <h3 className={TITLE_CLASS}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={contentId}
              onClick={() => setOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-de-xs uppercase hover:text-de-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
            >
              <ChevronDown
                aria-hidden="true"
                strokeWidth={2}
                className={cn("size-3.5 transition-transform duration-200", !open && "-rotate-90")}
              />
              {title}
              {countNode}
            </button>
          </h3>
        ) : (
          <h3 className={cn(TITLE_CLASS, "inline-flex items-center gap-1.5")}>
            {title}
            {countNode}
          </h3>
        )}
        {action}
      </div>
      {open && (
        <div id={contentId} className="flex flex-col gap-2.5">
          {children}
        </div>
      )}
    </section>
  );
}
