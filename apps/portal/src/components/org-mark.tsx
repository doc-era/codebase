import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

/** The firm's monogram tile (until firms can upload a logo). */
export function OrgMark({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-de-md bg-de-ink font-de-display text-[13px] font-bold leading-none text-de-surface",
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
