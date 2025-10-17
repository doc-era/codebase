"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FolderPlus, FilePlus } from "lucide-react";
import { CreateFolderDialog } from "@/components/documents/CreateFolderDialog";
import { CreateDocumentDialog } from "@/components/documents/CreateDocumentDialog";
import { DocumentTreeView } from "@/components/documents/DocumentTreeView";
import { DocumentDetailsPanel } from "@/components/documents/DocumentDetailsPanel";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { TreeNode } from "@/types/document";

export default function DocumentsPage() {
  const { orgId } = useParams();
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createDocumentOpen, setCreateDocumentOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{
    id: string;
    type: "folder" | "document";
  } | null>(null);

  const { data: treeData } = useFolderTreeQuery({
    organizationId: orgId as string,
  });

  // Find selected node in tree
  const findNodeById = (
    nodes: TreeNode[] | undefined,
    id: string
  ): TreeNode | null => {
    if (!nodes) return null;

    for (const node of nodes) {
      if (node.id === id) return node;
      if (node.children) {
        const found = findNodeById(node.children, id);
        if (found) return found;
      }
    }
    return null;
  };

  const selectedNode = selectedItem
    ? findNodeById(treeData, selectedItem.id)
    : null;

  const handleSelect = (id: string, type: "folder" | "document") => {
    setSelectedItem({ id, type });
  };

  // Get parent folder ID for new items
  const getParentFolderId = (): string | undefined => {
    if (selectedItem?.type === "folder") {
      return selectedItem.id;
    }
    return undefined;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Documentos</h1>
          <p className="text-muted-foreground">
            Gerencie documentos e pastas da organização
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setCreateFolderOpen(true)}>
            <FolderPlus className="mr-2 h-4 w-4" />
            Nova Pasta
          </Button>
          <Button onClick={() => setCreateDocumentOpen(true)}>
            <FilePlus className="mr-2 h-4 w-4" />
            Novo Documento
          </Button>
        </div>
      </div>

      {/* Content - Tree View + Details Panel */}
      <div className="flex h-[calc(100vh-240px)] gap-4 border rounded-lg overflow-hidden">
        {/* Sidebar - Tree */}
        <div className="w-80 border-r overflow-y-auto bg-muted/20">
          <DocumentTreeView
            organizationId={orgId as string}
            selectedId={selectedItem?.id}
            onSelect={handleSelect}
          />
        </div>

        {/* Details Panel */}
        <div className="flex-1 overflow-y-auto">
          <DocumentDetailsPanel selectedNode={selectedNode} />
        </div>
      </div>

      {/* Dialogs */}
      <CreateFolderDialog
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        organizationId={orgId as string}
        parentFolderId={getParentFolderId()}
      />

      <CreateDocumentDialog
        open={createDocumentOpen}
        onOpenChange={setCreateDocumentOpen}
        organizationId={orgId as string}
        folderId={getParentFolderId()}
      />
    </div>
  );
}
