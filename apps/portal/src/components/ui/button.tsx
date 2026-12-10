import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// Doc Era buttons: 36px default, 32px sm, 44px lg (auth screens); one primary per view.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-de-md border border-transparent font-de-sans text-sm font-medium transition-colors duration-150 ease-out cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring",
  {
    variants: {
      variant: {
        default: "bg-de-brand text-de-on-brand shadow-de-sm hover:bg-de-brand-hover",
        destructive: "bg-de-danger text-de-on-danger hover:opacity-90",
        outline:
          "bg-de-surface text-de-ink border-de-border-strong shadow-de-sm hover:bg-de-surface-hover",
        secondary: "bg-de-surface-sunken text-de-ink hover:bg-de-surface-hover",
        ghost: "text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink",
        link: "text-de-brand-ink underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3.5",
        sm: "h-8 rounded-de-sm px-2.5 text-[13px]",
        lg: "h-11 px-[18px] text-[15px]",
        icon: "size-9",
        "icon-sm": "size-8 rounded-de-sm",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
