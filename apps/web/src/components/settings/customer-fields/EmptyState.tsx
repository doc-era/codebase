"use client";

import { ListChecks } from "lucide-react";
import { PanelEmpty } from "@/components/de";

interface EmptyStateProps {
  hasSearch?: boolean;
}

export function EmptyState({ hasSearch = false }: EmptyStateProps) {
  return (
    <PanelEmpty
      icon={<ListChecks strokeWidth={1.75} />}
      title={hasSearch ? "Nenhum campo encontrado" : "Nenhum campo personalizado"}
    >
      {hasSearch ? "Ajuste a busca." : "Crie um campo para guardar outras informações sobre seus clientes."}
    </PanelEmpty>
  );
}
