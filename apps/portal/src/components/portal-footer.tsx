import Image from "next/image";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Doc Era credit: the firm's brand leads, Doc Era only signs the footer. */
export function PortalFooter({ className }: { className?: string }) {
  const t = useTranslations();
  return (
    <footer className={cn("flex items-center justify-center gap-2 text-xs text-de-ink-subtle", className)}>
      <span>{t("portal.footer.poweredBy")}</span>
      <Image src="/logo/docera/wordmark-navy.png" alt={t("portal.footer.logoAlt")} width={70} height={13} className="h-[13px] w-auto" />
    </footer>
  );
}
