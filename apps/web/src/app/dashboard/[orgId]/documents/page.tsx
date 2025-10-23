"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FolderPlus, FilePlus, X, Search } from "lucide-react";
import { CreateFolderDialog } from "@/components/documents/CreateFolderDialog";
import { CreateDocumentDialog } from "@/components/documents/CreateDocumentDialog";
import { DocumentSearchDialog } from "@/components/documents/DocumentSearchDialog";
import { DocumentTreeView } from "@/components/documents/DocumentTreeView";
import { DocumentDetailsPanel } from "@/components/documents/DocumentDetailsPanel";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { TreeNode } from "@/types/document";
import { OrganizationPermissionGuard } from "../../../../components/guards/OrganizationPermissionGuard";

export default function DocumentsPage() {
  const { orgId } = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createDocumentOpen, setCreateDocumentOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{
    id: string;
    type: "folder" | "document";
  } | null>(null);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const { data: treeData } = useFolderTreeQuery({
    organizationId: orgId as string,
  });

  // Find selected node in tree
  const findNodeById = useCallback(
    (nodes: TreeNode[] | undefined, id: string): TreeNode | null => {
      if (!nodes) return null;

      for (const node of nodes) {
        if (node.id === id) return node;
        if (node.children) {
          const found = findNodeById(node.children, id);
          if (found) return found;
        }
      }
      return null;
    },
    []
  );

  const selectedNode = selectedItem
    ? findNodeById(treeData, selectedItem.id)
    : null;

  // Keyboard shortcut for search (Cmd/Ctrl + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Sync state with URL on load
  useEffect(() => {
    const itemId = searchParams.get("itemId");
    const itemType = searchParams.get("itemType") as
      | "folder"
      | "document"
      | null;

    if (!treeData) {
      return;
    }

    if (itemId && itemType) {
      // Verificar se item existe na árvore
      const node = findNodeById(treeData, itemId);
      if (node) {
        setSelectedItem({ id: itemId, type: itemType });
      } else {
        // Item não encontrado, limpar URL
        router.replace(`/dashboard/${orgId}/documents`);
      }
    }
  }, [searchParams, treeData, orgId, router, findNodeById]);

  const handleSelect = (id: string, type: "folder" | "document") => {
    setSelectedItem({ id, type });

    // Atualizar URL
    const params = new URLSearchParams(searchParams.toString());
    params.set("itemId", id);
    params.set("itemType", type);
    router.push(`/dashboard/${orgId}/documents?${params.toString()}`);
  };

  const handleClearSelection = () => {
    setSelectedItem(null);
    router.push(`/dashboard/${orgId}/documents`);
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
          {selectedItem && (
            <Button variant="ghost" onClick={handleClearSelection}>
              <X className="mr-2 h-4 w-4" />
              Limpar Seleção
            </Button>
          )}
          <OrganizationPermissionGuard permission="documents.view">
            <Button variant="outline" onClick={() => setSearchOpen(true)}>
              <Search className="mr-2 h-4 w-4" />
              Buscar
              <kbd className="ml-2 pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                <span className="text-xs">⌘</span>K
              </kbd>
            </Button>
          </OrganizationPermissionGuard>
          <OrganizationPermissionGuard permission="folders.create">
            <Button variant="outline" onClick={() => setCreateFolderOpen(true)}>
              <FolderPlus className="mr-2 h-4 w-4" />
              Nova Pasta
            </Button>
          </OrganizationPermissionGuard>
          <OrganizationPermissionGuard permission="documents.create">
            <Button onClick={() => setCreateDocumentOpen(true)}>
              <FilePlus className="mr-2 h-4 w-4" />
              Novo Documento
            </Button>
          </OrganizationPermissionGuard>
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
            expandedIds={expandedIds}
            onExpandedChange={setExpandedIds}
          />
        </div>

        {/* Details Panel */}
        <div className="flex-1 overflow-y-auto">
          <DocumentDetailsPanel selectedNode={selectedNode} />
        </div>
      </div>

      {/* Dialogs */}
      <DocumentSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        organizationId={orgId as string}
      />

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
