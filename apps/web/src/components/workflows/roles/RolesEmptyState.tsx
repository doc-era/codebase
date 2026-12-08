import { UserCog } from "lucide-react";
import { PanelEmpty } from "@/components/de";

export function RolesEmptyState() {
  return (
    <PanelEmpty icon={<UserCog strokeWidth={1.75} />} title="Nenhum cargo personalizado criado">
      Crie cargos personalizados para organizar sua equipe e definir responsabilidades em fluxos de aprovação
    </PanelEmpty>
  );
}
