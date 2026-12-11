"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { ChevronRight, FileSignature, FileText, Folder, FolderPlus, MoreHorizontal, Pencil, Trash2, Upload } from "lucide-react";
import { Button, InlineError, Panel, PanelError } from "@/components/de";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { CreateFolderDialog, DeleteFolderDialog, EditFolderDialog } from "@/components/documents/folders";
import { CreateDocumentDialog, DeleteDocumentDialog, EditDocumentDialog } from "@/components/documents/documents";
import { BatchSignatureRequestDialog } from "@/components/documents/signatures/BatchSignatureRequestDialog";
import { FolderTree } from "@/components/documents/explorer/FolderTree";
import { FolderContents, type RowActions } from "@/components/documents/explorer/FolderContents";
import { DocumentPanel } from "@/components/documents/explorer/DocumentPanel";
import { buildTreeIndex, folderPath, nextDeadline } from "@/components/documents/explorer/tree-utils";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";
import { useMoveDocumentMutation } from "@/hooks/api/documents/use-move-document.mutation";
import { useMoveFolderMutation } from "@/hooks/api/documents/use-move-folder.mutation";
import { useOrganizationProducts, useProductsErrorMessage } from "@/hooks/use-product";
import { useMediaQuery } from "@/hooks/use-media-query";
import type { TreeNode } from "@/types/document";

type Props = {
  params: Promise<{ orgId: string }>;
};

type DragData = { type: "folder" | "document"; id: string; name: string };

export default function DocumentsPage({ params }: Props) {
  const { orgId } = use(params);
  const t = useTranslations();
  const productsError = useProductsErrorMessage();
  const router = useRouter();
  const searchParams = useSearchParams();

  const showTree = useMediaQuery("(min-width: 1024px)");
  const inlineDetails = useMediaQuery("(min-width: 1280px)");
  const compactList = !useMediaQuery("(min-width: 768px)");

  const { data: tree, isLoading, isError, refetch, isRefetching } = useFolderTreeQuery({ organizationId: orgId });
  const loadFailed = isError && !tree;
  const index = useMemo(() => buildTreeIndex(tree), [tree]);

  // Signature/approval actions here and in DocumentPanel stay hidden until the plan is known;
  // if it fails to load, the InlineError under the header says so (once, for the whole page).
  const {
    hasProduct,
    isError: productsFailed,
    refetch: retryProducts,
    isRefetching: isRetryingProducts,
  } = useOrganizationProducts(orgId);
  const hasSigner = useMemo(() => hasProduct("document-signer"), [hasProduct]);

  // URL is the source of truth (keeps links from Início working):
  // ?itemId=<folder>&itemType=folder opens a folder,
  // ?itemId=<doc>&itemType=document opens the doc's folder with the doc selected.
  // (itemType is redundant with the node's own type, so only itemId is read.)
  const itemId = searchParams.get("itemId");
  const urlNode = itemId ? index.byId.get(itemId) : undefined;

  const currentFolderId =
    urlNode?.type === "folder" ? urlNode.id : urlNode?.type === "document" ? (index.parentOf.get(urlNode.id) ?? null) : null;
  const selectedDoc = urlNode?.type === "document" ? (urlNode as TreeNode & { type: "document" }) : null;

  // Unknown id (deleted, moved out of reach): fall back to the root.
  useEffect(() => {
    if (tree && itemId && !urlNode) router.replace(`/dashboard/${orgId}/documents`);
  }, [tree, itemId, urlNode, orgId, router]);

  const go = useCallback(
    (id: string | null, type?: "folder" | "document") => {
      router.push(id && type ? `/dashboard/${orgId}/documents?itemId=${id}&itemType=${type}` : `/dashboard/${orgId}/documents`);
    },
    [orgId, router]
  );

  const path = useMemo(() => folderPath(index, currentFolderId), [index, currentFolderId]);
  const currentFolder = path[path.length - 1] ?? null;
  const items = useMemo(() => (currentFolder ? (currentFolder.children ?? []) : (tree ?? [])), [currentFolder, tree]);

  // Tree expansion: user toggles + always the path to the current folder.
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const expandedIds = useMemo(() => {
    const ids = new Set(expanded);
    path.slice(0, -1).forEach((f) => ids.add(f.id));
    return ids;
  }, [expanded, path]);
  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (expandedIds.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // Dialogs
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [createDocumentOpen, setCreateDocumentOpen] = useState(false);
  const [batchSignatureOpen, setBatchSignatureOpen] = useState(false);
  const [editing, setEditing] = useState<TreeNode | null>(null);
  const [deleting, setDeleting] = useState<TreeNode | null>(null);

  const actions: RowActions = {
    onOpenFolder: (id) => go(id, "folder"),
    onSelectDocument: (id) => go(id, "document"),
    onEdit: setEditing,
    onDelete: setDeleting,
  };

  // Drag and drop: rows (folder contents) onto folders (tree or folder rows).
  const moveDocument = useMoveDocumentMutation({ organizationId: orgId });
  const moveFolder = useMoveFolderMutation({ organizationId: orgId });
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const [dragging, setDragging] = useState<DragData | null>(null);

  const onDragStart = (e: DragStartEvent) => setDragging((e.active.data.current as DragData) ?? null);
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null);
    const data = e.active.data.current as DragData | undefined;
    const target = e.over?.data.current as { folderId: string | null } | undefined;
    if (!data || !target) return;
    const targetFolderId = target.folderId;
    if (targetFolderId === data.id) return;
    if (index.parentOf.get(data.id) === targetFolderId) return; // already there
    if (data.type === "document") {
      moveDocument.mutate({ documentId: data.id, targetFolderId });
    } else {
      // A folder can't go inside its own subtree.
      if (targetFolderId && folderPath(index, targetFolderId).some((f) => f.id === data.id)) return;
      moveFolder.mutate({ folderId: data.id, targetParentFolderId: targetFolderId });
    }
  };

  // Header summary
  const docs = items.filter((n) => n.type === "document");
  const subfolders = items.filter((n) => n.type === "folder");
  const dueSoon = docs.filter((d) => {
    const next = nextDeadline(d);
    return next && next.daysUntil <= 30;
  }).length;
  const documentsSummary = t("documents.explorer.page.documentsCount", { count: docs.length });
  const summary = subfolders.length
    ? t("documents.explorer.page.summaryBoth", {
        documents: documentsSummary,
        folders: t("documents.explorer.page.foldersCount", { count: subfolders.length }),
      })
    : documentsSummary;

  const panel = selectedDoc ? (
    <DocumentPanel
      node={selectedDoc}
      orgId={orgId}
      onClose={() => go(currentFolderId, currentFolderId ? "folder" : undefined)}
      onEdit={() => setEditing(selectedDoc)}
      onDelete={() => setDeleting(selectedDoc)}
      className={inlineDetails ? "w-[380px] shrink-0" : "h-full rounded-none border-0"}
    />
  ) : null;

  return (
    <div className="flex flex-col gap-5 font-de-sans text-sm text-de-ink lg:h-[calc(100dvh-3.5rem-4.75rem)]">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <nav aria-label={t("documents.explorer.page.pathLabel")}>
            <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-[13px] leading-[18px] text-de-ink-muted">
              <li>
                {currentFolder ? (
                  <button type="button" onClick={() => go(null)} className="hover:text-de-brand-ink hover:underline">
                    {t("documents.explorer.page.title")}
                  </button>
                ) : (
                  <span aria-current="page" className="font-medium text-de-ink">
                    {t("documents.explorer.page.title")}
                  </span>
                )}
              </li>
              {path.map((folder, i) => (
                <li key={folder.id} className="flex items-center gap-1.5">
                  <ChevronRight className="size-3.5 text-de-ink-subtle" aria-hidden="true" />
                  {i === path.length - 1 ? (
                    <span aria-current="page" className="font-medium text-de-ink">
                      {folder.name}
                    </span>
                  ) : (
                    <button type="button" onClick={() => go(folder.id, "folder")} className="hover:text-de-brand-ink hover:underline">
                      {folder.name}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold">{currentFolder?.name ?? t("documents.explorer.page.title")}</h1>
            {currentFolder?.departments.map((d) => (
              <span key={d.id} className="inline-flex h-[22px] items-center rounded-de-sm bg-de-surface-sunken px-2 text-xs font-medium text-de-ink-muted">
                {d.name}
              </span>
            ))}
          </div>
          {!isLoading && !loadFailed && (
            <p className="m-0 text-de-ink-muted">
              {dueSoon > 0
                ? t("documents.explorer.page.summaryWithDue", {
                    summary,
                    due: t("documents.explorer.page.dueSoon", { count: dueSoon }),
                  })
                : summary}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {hasSigner && (
            <OrganizationPermissionGuard permission="document_signer.create_request">
              <Button variant="secondary" onClick={() => setBatchSignatureOpen(true)} className="max-sm:hidden">
                <FileSignature strokeWidth={1.75} aria-hidden="true" />
                {t("documents.explorer.page.batchSignature")}
              </Button>
            </OrganizationPermissionGuard>
          )}
          <OrganizationPermissionGuard permission="folders.create">
            <Button variant="secondary" onClick={() => setCreateFolderOpen(true)}>
              <FolderPlus strokeWidth={1.75} aria-hidden="true" />
              {t("documents.explorer.actions.newFolder")}
            </Button>
          </OrganizationPermissionGuard>
          <OrganizationPermissionGuard permission="documents.create">
            <Button variant="primary" onClick={() => setCreateDocumentOpen(true)}>
              <Upload strokeWidth={1.75} aria-hidden="true" />
              {t("documents.explorer.actions.uploadDocument")}
            </Button>
          </OrganizationPermissionGuard>
          {currentFolder && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" aria-label={t("documents.explorer.page.folderActions", { name: currentFolder.name })}>
                  <MoreHorizontal strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 font-de-sans">
                <OrganizationPermissionGuard permission="folders.edit">
                  <DropdownMenuItem onClick={() => setEditing(currentFolder)}>
                    <Pencil className="mr-2 size-4" />
                    {t("documents.explorer.page.editFolder")}
                  </DropdownMenuItem>
                </OrganizationPermissionGuard>
                <OrganizationPermissionGuard permission="folders.delete">
                  <DropdownMenuItem onClick={() => setDeleting(currentFolder)} className="text-de-danger focus:text-de-danger">
                    <Trash2 className="mr-2 size-4" />
                    {t("documents.explorer.page.deleteFolder")}
                  </DropdownMenuItem>
                </OrganizationPermissionGuard>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {productsFailed && (
        <InlineError onRetry={() => retryProducts()} retrying={isRetryingProducts}>
          {t("documents.explorer.page.productsUnavailable", { message: productsError })}
        </InlineError>
      )}

      {/* Workspace */}
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className="flex min-h-[480px] flex-1 gap-4 lg:min-h-0">
          {showTree && (
            <FolderTree
              tree={tree}
              index={index}
              loading={isLoading}
              currentFolderId={currentFolderId}
              expandedIds={expandedIds}
              onToggle={toggle}
              onOpenFolder={(id) => go(id, id ? "folder" : undefined)}
              onCreateFolder={() => setCreateFolderOpen(true)}
            />
          )}
          {isLoading ? (
            <div className="flex-1 animate-pulse rounded-de-lg border border-de-border bg-de-surface" aria-busy="true" aria-label={t("documents.explorer.page.loading")} />
          ) : loadFailed ? (
            <Panel className="flex-1 self-start">
              <PanelError title={t("documents.explorer.page.loadError")} onRetry={refetch} retrying={isRefetching} />
            </Panel>
          ) : (
            <FolderContents
              key={currentFolderId ?? "root"}
              items={items}
              index={index}
              actions={actions}
              selectedId={selectedDoc?.id ?? null}
              compact={compactList}
              onUpload={() => setCreateDocumentOpen(true)}
              onCreateFolder={() => setCreateFolderOpen(true)}
            />
          )}
          {inlineDetails && panel}
        </div>
        <DragOverlay>
          {dragging && (
            <div className="flex items-center gap-2 rounded-de-md border border-de-border bg-de-surface px-3 py-2 font-de-sans text-sm text-de-ink shadow-de-md">
              {dragging.type === "folder" ? (
                <Folder className="size-4 text-de-brand-ink" aria-hidden="true" />
              ) : (
                <FileText className="size-4 text-de-ink-muted" aria-hidden="true" />
              )}
              {dragging.name}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* Details below 1280px: a sheet from the right (bottom on phones) */}
      {!inlineDetails && (
        <Sheet open={!!selectedDoc} onOpenChange={(open) => !open && go(currentFolderId, currentFolderId ? "folder" : undefined)}>
          <SheetContent side={compactList ? "bottom" : "right"} className="flex h-[90dvh] flex-col gap-0 p-0 sm:h-full sm:max-w-[420px] [&>button]:hidden">
            <SheetTitle className="sr-only">{selectedDoc?.name ?? t("documents.explorer.page.documentFallback")}</SheetTitle>
            {panel}
          </SheetContent>
        </Sheet>
      )}

      {/* Dialogs */}
      <CreateFolderDialog
        open={createFolderOpen}
        onOpenChange={setCreateFolderOpen}
        organizationId={orgId}
        parentFolderId={currentFolderId ?? undefined}
      />
      <CreateDocumentDialog
        open={createDocumentOpen}
        onOpenChange={setCreateDocumentOpen}
        organizationId={orgId}
        folderId={currentFolderId ?? undefined}
      />
      {hasSigner && (
        <BatchSignatureRequestDialog open={batchSignatureOpen} onOpenChange={setBatchSignatureOpen} organizationId={orgId} />
      )}
      {editing?.type === "folder" && (
        <EditFolderDialog open onOpenChange={(open) => !open && setEditing(null)} organizationId={orgId} folder={editing} />
      )}
      {editing?.type === "document" && (
        <EditDocumentDialog open onOpenChange={(open) => !open && setEditing(null)} organizationId={orgId} document={editing} />
      )}
      {deleting?.type === "folder" && (
        <DeleteFolderDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          organizationId={orgId}
          folder={deleting}
          onSuccess={() => {
            const parent = index.parentOf.get(deleting.id) ?? null;
            setDeleting(null);
            if (currentFolderId && folderPath(index, currentFolderId).some((f) => f.id === deleting.id)) {
              go(parent, parent ? "folder" : undefined);
            }
          }}
        />
      )}
      {deleting?.type === "document" && (
        <DeleteDocumentDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          organizationId={orgId}
          document={deleting}
          onSuccess={() => {
            setDeleting(null);
            if (selectedDoc?.id === deleting.id) go(currentFolderId, currentFolderId ? "folder" : undefined);
          }}
        />
      )}
    </div>
  );
}
