"use client";

import { UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Notice } from "../ui";

export function EmptyState() {
  const t = useTranslations();
  return (
    <Notice icon={<UserRound strokeWidth={1.75} />} title={t("customers.detail.notFound")}>
      {t("customers.detail.notFoundHint")}
    </Notice>
  );
}
