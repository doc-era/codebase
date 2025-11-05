"use client";

import { useEffect } from "react";
import { FolderOpen } from "lucide-react";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { DocumentTreeNode } from "./DocumentTreeNode";
import { RootDropZone } from "./RootDropZone";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { useMoveDocumentMutation } from "@/hooks/api/documents/use-move-document.mutation";
import { useMoveFolderMutation } from "@/hooks/api/documents/use-move-folder.mutation";
import { Skeleton } from "@/components/ui/skeleton";
import { TreeNode } from "@/types/document";
import { FileText, Folder } from "lucide-react";
import { useState } from "react";

interface DocumentTreeViewProps {
  organizationId: string;
  selectedId?: string;
  onSelect: (id: string, type: "folder" | "document") => void;
  expandedIds: string[];
  onExpandedChange: (ids: string[]) => void;
}

interface DragData {
  type: "folder" | "document";
  id: string;
  name: string;
}

export function DocumentTreeView({
  organizationId,
  selectedId,
  onSelect,
  expandedIds,
  onExpandedChange,
}: DocumentTreeViewProps) {
  const { data, isLoading, error } = useFolderTreeQuery({ organizationId });
  const [activeItem, setActiveItem] = useState<DragData | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const moveDocumentMutation = useMoveDocumentMutation({ organizationId });
  const moveFolderMutation = useMoveFolderMutation({ organizationId });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 8px de movimento antes de iniciar o drag
      },
    })
  );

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

  const handleDragStart = (event: DragStartEvent) => {
    const dragData = event.active.data.current as DragData | undefined;
    if (dragData) {
      setActiveItem(dragData);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const overId = event.over?.id as string | null;
    setOverId(overId);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    setActiveItem(null);
    setOverId(null);

    // Se não há over, o drop foi fora de uma área válida
    if (!over) {
      return;
    }

    const dragData = active.data.current as DragData;
    const targetId = over.id as string;

    // Verificar se está tentando mover para a raiz
    const isMovingToRoot = targetId === "root";
    const targetFolderId = isMovingToRoot ? null : (targetId as string);

    // Não permitir drop sobre si mesmo (exceto na raiz)
    if (!isMovingToRoot && active.id === over.id) {
      return;
    }

    if (dragData.type === "document") {
      moveDocumentMutation.mutate({
        documentId: dragData.id,
        targetFolderId,
      });
    } else if (dragData.type === "folder") {
      // Não permitir mover pasta para dentro de si mesma
      if (targetFolderId === dragData.id) {
        return;
      }

      moveFolderMutation.mutate({
        folderId: dragData.id,
        targetParentFolderId: targetFolderId,
      });
    }
  };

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
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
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
            overId={overId}
          />
        ))}

        {/* Área de drop explícita para a raiz */}
        <RootDropZone overId={overId} hasItems={data.length > 0} />
      </div>

      <DragOverlay>
        {activeItem ? (
          <div className="flex items-center gap-2 px-2 py-1 bg-background border rounded-md shadow-lg">
            {activeItem.type === "folder" ? (
              <Folder className="h-4 w-4 text-blue-500" />
            ) : (
              <FileText className="h-4 w-4 text-green-500" />
            )}
            <span className="text-sm">{activeItem.name}</span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
