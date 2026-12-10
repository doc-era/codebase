import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const skeletonVariants = cva(
  "bg-accent animate-pulse rounded-md",
  {
    variants: {
      variant: {
        default: "bg-accent",
        text: "h-4 w-full",
        circular: "rounded-full",
        rectangular: "rounded-md",
        rounded: "rounded-lg",
      },
      size: {
        sm: "h-3",
        default: "h-4",
        md: "h-5",
        lg: "h-6",
        xl: "h-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

interface SkeletonProps
  extends React.ComponentProps<"div">,
    VariantProps<typeof skeletonVariants> {}

function Skeleton({ className, variant, size, ...props }: SkeletonProps) {
  return (
    <div
      data-slot="skeleton"
      className={cn(skeletonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Skeleton, skeletonVariants };
