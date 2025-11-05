"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FolderSectionProps } from "./types";

export function FolderContentSection({ selectedNode }: FolderSectionProps) {
  if (selectedNode.type !== "folder" || !selectedNode.children) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Conteúdo</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          {selectedNode.children.length}{" "}
          {selectedNode.children.length === 1 ? "item" : "itens"}
        </p>
      </CardContent>
    </Card>
  );
}
