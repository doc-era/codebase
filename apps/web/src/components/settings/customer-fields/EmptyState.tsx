"use client";

import { ListChecks } from "lucide-react";

interface EmptyStateProps {
  hasSearch?: boolean;
}

export function EmptyState({ hasSearch = false }: EmptyStateProps) {
  return (
    <div className="py-12 text-center">
      <ListChecks className="mx-auto h-12 w-12 text-muted-foreground/50" />
      <h3 className="mt-4 text-sm font-semibold text-foreground">
        {hasSearch ? "Nenhum campo encontrado" : "Nenhum campo personalizado"}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground">
        {hasSearch
          ? "Tente ajustar sua pesquisa para encontrar campos."
          : "Comece criando seu primeiro campo personalizado para adicionar informações extras aos clientes."}
      </p>
    </div>
  );
}

