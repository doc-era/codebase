import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-de-md border border-de-border-strong bg-de-surface px-3 font-de-sans text-sm text-de-ink outline-none transition-colors placeholder:text-de-ink-subtle hover:border-de-ink-muted disabled:cursor-not-allowed disabled:opacity-45 read-only:bg-de-surface-sunken",
        "focus-visible:border-de-focus-ring focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-de-focus-ring",
        "aria-invalid:border-de-danger",
        className
      )}
      {...props}
    />
  );
}

export { Input };
