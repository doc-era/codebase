"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { FileQuestion } from "lucide-react";
import { buttonClass } from "@/components/de";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";
import { PublicCard, PublicShell } from "@/components/public/PublicShell";

export default function NotFound() {
  const t = useTranslations();

  return (
    <PublicShell label={t("public.notFound.label")} actions={<PublicLanguageSwitcher />}>
      <PublicCard
        icon={<FileQuestion strokeWidth={1.75} />}
        title={t("public.notFound.title")}
        description={t("public.notFound.description")}
      >
        <Link href="/" className={buttonClass({ variant: "primary", size: "lg", className: "w-full" })}>
          {t("public.notFound.home")}
        </Link>
      </PublicCard>
    </PublicShell>
  );
}
