import { useTranslations } from "next-intl";
import { UserCog } from "lucide-react";
import { PanelEmpty } from "@/components/de";

export function RolesEmptyState() {
  const t = useTranslations();
  return (
    <PanelEmpty icon={<UserCog strokeWidth={1.75} />} title={t("workflows.roles.empty.title")}>
      {t("workflows.roles.empty.description")}
    </PanelEmpty>
  );
}
