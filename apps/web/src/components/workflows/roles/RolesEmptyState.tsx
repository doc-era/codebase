"use client";

import { UserCog } from "lucide-react";

export function RolesEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="rounded-full bg-muted p-4 mb-4">
        <UserCog className="h-10 w-10 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold mb-2">
        Nenhum cargo personalizado criado
      </h3>
      <p className="text-muted-foreground mb-6 max-w-md">
        Crie cargos personalizados para organizar sua equipe e definir
        responsabilidades em fluxos de aprovação
      </p>
    </div>
  );
}
