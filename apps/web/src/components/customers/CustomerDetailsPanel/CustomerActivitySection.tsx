"use client";

import { History } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { BaseSectionProps } from "./types";
import { CollapsibleCard } from "../../ui/CollapsibleCard";

export function CustomerActivitySection({
  customer: _customer,
  orgId: _orgId,
}: BaseSectionProps) {
  // TODO: Implementar histórico de atividades usando audit logs
  // Por enquanto, apenas mostra uma seção vazia

  return (
    <CollapsibleCard
      id="customer-activity"
      header={
        <CardTitle className="text-base flex items-center gap-2">
          <History className="h-4 w-4" />
          Histórico de Atividades
        </CardTitle>
      }
    >
      <div className="py-8 text-center">
        <p className="text-sm text-muted-foreground">
          Histórico de atividades em breve...
        </p>
      </div>
    </CollapsibleCard>
  );
}

