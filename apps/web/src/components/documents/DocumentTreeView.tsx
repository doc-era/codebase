"use client";

import { useEffect } from "react";
import { FolderOpen } from "lucide-react";
import { DocumentTreeNode } from "./DocumentTreeNode";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { Skeleton } from "@/components/ui/skeleton";
import { TreeNode } from "@/types/document";

interface DocumentTreeViewProps {
  organizationId: string;
  selectedId?: string;
  onSelect: (id: string, type: "folder" | "document") => void;
  expandedIds: string[];
  onExpandedChange: (ids: string[]) => void;
}

export function DocumentTreeView({
  organizationId,
  selectedId,
  onSelect,
  expandedIds,
  onExpandedChange,
}: DocumentTreeViewProps) {
  const { data, isLoading, error } = useFolderTreeQuery({ organizationId });

  // Função para encontrar caminho até um nó
  const findPathToNode = (
    nodes: TreeNode[],
    targetId: string,
    currentPath: string[] = []
  ): string[] | null => {
    for (const node of nodes) {
      if (node.id === targetId) {
        return [...currentPath, node.id];
      }
      if (node.children) {
        const path = findPathToNode(node.children, targetId, [
          ...currentPath,
          node.id,
        ]);
        if (path) return path;
      }
    }
    return null;
  };

  // Expandir automaticamente até o item selecionado
  useEffect(() => {
    if (selectedId && data) {
      const path = findPathToNode(data, selectedId);
      if (path) {
        // Expandir todos os folders no caminho (exceto o último se for document)
        const foldersToExpand = path.slice(0, -1);
        onExpandedChange([...new Set([...expandedIds, ...foldersToExpand])]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, data]);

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
          expandedIds={expandedIds}
          onExpandedChange={onExpandedChange}
        />
      ))}
    </div>
  );
}
