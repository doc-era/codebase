"use client";

import { CardTitle } from "@/components/ui/card";
import { FolderSectionProps } from "./types";
import { CollapsibleCard } from "../../ui/CollapsibleCard";

export function FolderContentSection({ selectedNode }: FolderSectionProps) {
  if (selectedNode.type !== "folder" || !selectedNode.children) {
    return null;
  }

  return (
    <CollapsibleCard
      id="folder-content"
      header={<CardTitle className="text-base">Conteúdo</CardTitle>}
    >
      <p className="text-sm text-muted-foreground">
        {selectedNode.children.length}{" "}
        {selectedNode.children.length === 1 ? "item" : "itens"}
      </p>
    </CollapsibleCard>
  );
}
