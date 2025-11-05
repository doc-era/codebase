"use client";

import { FileText } from "lucide-react";

export function EmptyState() {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="text-center">
        <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-medium mb-2">
          Selecione um item para ver detalhes
        </h3>
        <p className="text-sm text-muted-foreground">
          Clique em uma pasta ou documento na árvore à esquerda
        </p>
      </div>
    </div>
  );
}
