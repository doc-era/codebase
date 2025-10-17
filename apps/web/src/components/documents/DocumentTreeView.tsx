"use client";

import { FolderOpen } from "lucide-react";
import { DocumentTreeNode } from "./DocumentTreeNode";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { Skeleton } from "@/components/ui/skeleton";

interface DocumentTreeViewProps {
  organizationId: string;
  selectedId?: string;
  onSelect: (id: string, type: "folder" | "document") => void;
}

export function DocumentTreeView({
  organizationId,
  selectedId,
  onSelect,
}: DocumentTreeViewProps) {
  const { data, isLoading, error } = useFolderTreeQuery({ organizationId });

  if (isLoading) {
    return (
      <div className="space-y-2 p-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 text-center">
        <p className="text-sm text-destructive">
          Erro ao carregar documentos. Tente novamente.
        </p>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <FolderOpen className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-sm font-medium mb-2">Nenhum item encontrado</h3>
        <p className="text-xs text-muted-foreground">
          Crie uma pasta ou documento para começar
        </p>
      </div>
    );
  }

  return (
    <div className="py-2">
      {data.map((node) => (
        <DocumentTreeNode
          key={node.id}
          node={node}
          level={0}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}
