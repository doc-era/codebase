"use client";

import { ListChecks } from "lucide-react";
import { useTranslations } from "next-intl";
import { PanelEmpty } from "@/components/de";

interface EmptyStateProps {
  hasSearch?: boolean;
}

export function EmptyState({ hasSearch = false }: EmptyStateProps) {
  const t = useTranslations();
  return (
    <PanelEmpty
      icon={<ListChecks strokeWidth={1.75} />}
      title={hasSearch ? t("customers.fields.empty.noneFound") : t("customers.fields.empty.none")}
    >
      {hasSearch ? t("customers.fields.empty.hintSearch") : t("customers.fields.empty.hint")}
    </PanelEmpty>
  );
}
