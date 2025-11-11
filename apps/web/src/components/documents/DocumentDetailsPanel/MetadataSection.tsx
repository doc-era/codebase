"use client";

import { Calendar } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { BaseSectionProps } from "./types";
import { CollapsibleCard } from "../../ui/CollapsibleCard";

export function MetadataSection({ selectedNode }: BaseSectionProps) {
  return (
    <CollapsibleCard
      id="metadata"
      header={
        <CardTitle className="text-base flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          Informações
        </CardTitle>
      }
    >
      <div className="space-y-3">
        <div>
          <span className="text-sm font-medium">Criado por</span>
          <p className="text-sm text-muted-foreground">
            {selectedNode.createdBy.firstName} {selectedNode.createdBy.lastName}
          </p>
          <p className="text-xs text-muted-foreground">
            {selectedNode.createdBy.email}
          </p>
        </div>
        <div>
          <span className="text-sm font-medium">Criado em</span>
          <p className="text-sm text-muted-foreground">
            {formatDistanceToNow(new Date(selectedNode.createdAt), {
              addSuffix: true,
              locale: ptBR,
            })}
          </p>
        </div>
        <div>
          <span className="text-sm font-medium">Atualizado em</span>
          <p className="text-sm text-muted-foreground">
            {formatDistanceToNow(new Date(selectedNode.updatedAt), {
              addSuffix: true,
              locale: ptBR,
            })}
          </p>
        </div>
      </div>
    </CollapsibleCard>
  );
}
