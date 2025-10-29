import { FileCheck } from "lucide-react";

export function PoliciesEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <FileCheck className="h-16 w-16 text-muted-foreground mb-4" />
      <h3 className="text-lg font-semibold mb-2">
        Nenhuma política de aprovação criada ainda
      </h3>
      <p className="text-sm text-muted-foreground max-w-md">
        Crie sua primeira política de aprovação para automatizar o fluxo de
        aprovação de documentos
      </p>
    </div>
  );
}

