"use client";

import { useState, useEffect, useCallback, use, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  FolderPlus,
  FilePlus,
  X,
  Plus,
  Folder,
  FileText,
  FileSignature,
} from "lucide-react";
import { CreateFolderDialog } from "@/components/documents/folders";
import { CreateDocumentDialog } from "@/components/documents/documents";
import { DocumentTreeView } from "@/components/documents/tree";
import { DocumentDetailsPanel } from "@/components/documents/DocumentDetailsPanel";
import { BatchSignatureRequestDialog } from "@/components/documents/signatures/BatchSignatureRequestDialog";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { TreeNode } from "@/types/document";
import { OrganizationPermissionGuard } from "../../../../components/guards/OrganizationPermissionGuard";
import { useOrganizationProduct } from "../../../../hooks/use-product";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function DocumentsPage({ params }: Props) {
  const { orgId } = use(params);
  const searchParams = useSearchParams();
  const router = useRouter();
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createDocumentOpen, setCreateDocumentOpen] = useState(false);
  const [batchSignatureOpen, setBatchSignatureOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{
    id: string;
    type: "folder" | "document";
  } | null>(null);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [isMobile, setIsMobile] = useState(false);

  const { data: treeData } = useFolderTreeQuery({
    organizationId: orgId as string,
  });
  const hasProduct = useOrganizationProduct(orgId);

  const hasSignatureProduct = useMemo(
    () => hasProduct("document-signer"),
    [hasProduct]
  );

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

  // Detect mobile screen size
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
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
    const newParams = new URLSearchParams(searchParams.toString());
    newParams.set("itemId", id);
    newParams.set("itemType", type);
    router.push(`/dashboard/${orgId}/documents?${newParams.toString()}`);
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
    <div className="space-y-6 @container">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />

        <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
          <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
              <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                Documentos
              </span>
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Gerencie documentos e pastas da organização
            </p>
          </div>

          {/* Botões responsivos */}
          <div className="flex flex-wrap gap-2 sm:gap-3">
            {/* Botões visíveis em desktop */}
            <div className="hidden @[900px]:flex gap-2">
              {selectedItem && (
                <Button
                  variant="ghost"
                  onClick={handleClearSelection}
                  className="shadow-sm transition-all duration-200 hover:shadow-md"
                >
                  <X className="mr-2 h-4 w-4" />
                  Limpar Seleção
                </Button>
              )}
              <OrganizationPermissionGuard permission="folders.create">
                <Button
                  variant="outline"
                  onClick={() => setCreateFolderOpen(true)}
                  className="shadow-sm transition-all duration-200 hover:shadow-md"
                >
                  <FolderPlus className="mr-2 h-4 w-4" />
                  Nova Pasta
                </Button>
              </OrganizationPermissionGuard>
              <OrganizationPermissionGuard permission="documents.create">
                <Button
                  onClick={() => setCreateDocumentOpen(true)}
                  className="shadow-sm transition-all duration-200 hover:shadow-md"
                >
                  <FilePlus className="mr-2 h-4 w-4" />
                  Novo Documento
                </Button>
              </OrganizationPermissionGuard>
              {hasSignatureProduct && (
                <OrganizationPermissionGuard permission="document_signer.create_request">
                  <Button
                    variant="outline"
                    onClick={() => setBatchSignatureOpen(true)}
                    className="shadow-sm transition-all duration-200 hover:shadow-md"
                  >
                    <FileSignature className="mr-2 h-4 w-4" />
                    Assinatura em Lote
                  </Button>
                </OrganizationPermissionGuard>
              )}
            </div>

            {/* Dropdown em mobile/tablet */}
            <div className="@[900px]:hidden w-full @[400px]:w-auto">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="w-full shadow-sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Ações
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  {selectedItem && (
                    <DropdownMenuItem onClick={handleClearSelection}>
                      <X className="mr-2 h-4 w-4" />
                      Limpar Seleção
                    </DropdownMenuItem>
                  )}
                  <OrganizationPermissionGuard permission="folders.create">
                    <DropdownMenuItem onClick={() => setCreateFolderOpen(true)}>
                      <FolderPlus className="mr-2 h-4 w-4" />
                      Nova Pasta
                    </DropdownMenuItem>
                  </OrganizationPermissionGuard>
                  <OrganizationPermissionGuard permission="documents.create">
                    <DropdownMenuItem
                      onClick={() => setCreateDocumentOpen(true)}
                    >
                      <FilePlus className="mr-2 h-4 w-4" />
                      Novo Documento
                    </DropdownMenuItem>
                  </OrganizationPermissionGuard>
                  <OrganizationPermissionGuard permission="document_signer.create_request">
                    <DropdownMenuItem
                      onClick={() => setBatchSignatureOpen(true)}
                    >
                      <FileSignature className="mr-2 h-4 w-4" />
                      Assinatura em Lote
                    </DropdownMenuItem>
                  </OrganizationPermissionGuard>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile: Tree only + Sheet for details */}
      <div className="@[768px]:hidden">
        <div className="h-[calc(100vh-280px)] border rounded-lg shadow-sm overflow-hidden bg-card transition-all duration-200">
          <div className="h-full overflow-y-auto bg-muted/10 p-2">
            <DocumentTreeView
              organizationId={orgId as string}
              selectedId={selectedItem?.id}
              onSelect={handleSelect}
              expandedIds={expandedIds}
              onExpandedChange={setExpandedIds}
            />
          </div>
        </div>
      </div>

      {/* Desktop: Two columns */}
      <div className="hidden @[768px]:flex h-[calc(100vh-240px)] gap-4">
        {/* Sidebar - Tree */}
        <div className="w-80 border rounded-lg shadow-sm overflow-hidden bg-card transition-all duration-200">
          <div className="h-full overflow-y-auto bg-muted/10 p-3">
            <DocumentTreeView
              organizationId={orgId as string}
              selectedId={selectedItem?.id}
              onSelect={handleSelect}
              expandedIds={expandedIds}
              onExpandedChange={setExpandedIds}
            />
          </div>
        </div>

        {/* Details Panel */}
        <div className="flex-1 border rounded-lg shadow-sm overflow-hidden bg-card transition-all duration-200">
          <div className="h-full overflow-y-auto">
            <DocumentDetailsPanel selectedNode={selectedNode} orgId={orgId} />
          </div>
        </div>
      </div>

      {/* Sheet para detalhes em mobile */}
      <Sheet
        open={!!selectedItem && isMobile}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedItem(null);
            router.push(`/dashboard/${orgId}/documents`);
          }
        }}
      >
        <SheetContent side="bottom" className="h-[90vh] p-0 flex flex-col">
          <SheetHeader className="relative overflow-hidden px-4 pt-4 pb-3 border-b shrink-0 bg-gradient-to-br from-card via-card to-muted/20">
            {/* Gradiente sutil de fundo */}
            <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
            <div className="relative">
              <SheetTitle className="flex items-center gap-2 sm:gap-3 text-lg sm:text-xl">
                {selectedNode?.type === "folder" ? (
                  <Folder className="h-5 w-5 sm:h-6 sm:w-6 text-blue-500 flex-shrink-0" />
                ) : (
                  <FileText className="h-5 w-5 sm:h-6 sm:w-6 text-green-500 flex-shrink-0" />
                )}
                <span className="truncate font-semibold">
                  {selectedNode?.name}
                </span>
              </SheetTitle>
              <SheetDescription className="text-left mt-1.5 text-sm">
                {selectedNode?.type === "folder" ? "Pasta" : "Documento"}
              </SheetDescription>
            </div>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto bg-card">
            <DocumentDetailsPanel selectedNode={selectedNode} orgId={orgId} />
          </div>
        </SheetContent>
      </Sheet>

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

      <BatchSignatureRequestDialog
        open={batchSignatureOpen}
        onOpenChange={setBatchSignatureOpen}
        organizationId={orgId as string}
      />
    </div>
  );
}
