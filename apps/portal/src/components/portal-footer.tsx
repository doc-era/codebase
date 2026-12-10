import Image from "next/image";
import { cn } from "@/lib/utils";

/** Doc Era credit: the firm's brand leads, Doc Era only signs the footer. */
export function PortalFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("flex items-center justify-center gap-2 text-xs text-de-ink-subtle", className)}>
      <span>Portal seguro com tecnologia</span>
      <Image src="/logo/docera/wordmark-navy.png" alt="Doc Era" width={70} height={13} className="h-[13px] w-auto" />
    </footer>
  );
}
