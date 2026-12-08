import { FileCheck } from "lucide-react";
import { PanelEmpty } from "@/components/de";

export function PoliciesEmptyState() {
  return (
    <PanelEmpty icon={<FileCheck strokeWidth={1.75} />} title="Nenhum fluxo de aprovação ainda">
      Crie o primeiro fluxo para organizar a aprovação de documentos.
    </PanelEmpty>
  );
}
