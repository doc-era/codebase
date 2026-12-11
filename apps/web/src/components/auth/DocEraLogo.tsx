import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

interface DocEraLogoProps {
  className?: string;
  href?: string;
}

/**
 * Doc Era mark + wordmark (design system: assets/Logos).
 * Navy files on light surfaces, white files under `.dark`.
 */
export function DocEraLogo({ className, href = "/" }: DocEraLogoProps) {
  const t = useTranslations();
  return (
    <Link
      href={href}
      aria-label={t("auth.kit.logoLabel")}
      className={cn(
        "inline-flex items-center gap-3 rounded-de-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring",
        className
      )}
    >
      <Image
        src="/logo/docera/mark-navy.png"
        alt=""
        width={31}
        height={32}
        priority
        className="h-8 w-auto dark:hidden"
      />
      <Image
        src="/logo/docera/mark-white.png"
        alt=""
        width={31}
        height={32}
        priority
        className="hidden h-8 w-auto dark:block"
      />
      <Image
        src="/logo/docera/wordmark-navy.png"
        alt=""
        width={81}
        height={15}
        priority
        className="h-[15px] w-auto dark:hidden"
      />
      <Image
        src="/logo/docera/wordmark-white.png"
        alt=""
        width={81}
        height={15}
        priority
        className="hidden h-[15px] w-auto dark:block"
      />
    </Link>
  );
}
