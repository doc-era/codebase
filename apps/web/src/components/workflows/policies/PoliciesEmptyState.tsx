import { useTranslations } from "next-intl";
import { FileCheck } from "lucide-react";
import { PanelEmpty } from "@/components/de";

export function PoliciesEmptyState() {
  const t = useTranslations();
  return (
    <PanelEmpty icon={<FileCheck strokeWidth={1.75} />} title={t("workflows.policies.empty.title")}>
      {t("workflows.policies.empty.description")}
    </PanelEmpty>
  );
}
