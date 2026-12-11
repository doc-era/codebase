"use client";

import { useDroppable } from "@dnd-kit/core";
import { useFormatter, useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Folder, FolderOpen, FolderInput, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { SkeletonLine } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import type { TreeNode } from "@/types/document";
import type { TreeIndex } from "./tree-utils";

/** Droppable ids are `folder:<id>` or `folder:root`; data carries the target folder. */
export function dropId(folderId: string | null, scope: string) {
  return `${scope}:${folderId ?? "root"}`;
}

function TreeRow({
  label,
  count,
  folderId,
  depth,
  active,
  expanded,
  hasChildren,
  onOpen,
  onToggle,
  icon,
}: {
  label: string;
  count?: number;
  folderId: string | null;
  depth: number;
  active: boolean;
  expanded?: boolean;
  hasChildren?: boolean;
  onOpen: () => void;
  onToggle?: () => void;
  icon: React.ReactNode;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const { setNodeRef, isOver } = useDroppable({
    id: dropId(folderId, "tree"),
    data: { folderId },
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "group flex h-8 items-center rounded-de-md text-[13px] leading-[18px] font-medium text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink",
        active && "bg-de-brand-soft text-de-ink",
        isOver && "bg-de-brand-soft ring-2 ring-de-focus-ring ring-inset"
      )}
      style={{ paddingLeft: 4 + depth * 14 }}
    >
      {hasChildren ? (
        <button
          type="button"
          onClick={onToggle}
          aria-label={expanded ? t("documents.explorer.tree.collapse", { name: label }) : t("documents.explorer.tree.expand", { name: label })}
          aria-expanded={expanded}
          className="grid size-5 shrink-0 place-items-center rounded-de-xs text-de-ink-subtle hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
        >
          {expanded ? <ChevronDown className="size-3.5" strokeWidth={2} /> : <ChevronRight className="size-3.5" strokeWidth={2} />}
        </button>
      ) : (
        <span className="size-5 shrink-0" aria-hidden="true" />
      )}
      <button
        type="button"
        onClick={onOpen}
        aria-current={active ? "page" : undefined}
        className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-de-sm pr-2 text-left focus-visible:outline-2 focus-visible:outline-de-focus-ring"
      >
        <span className={cn("shrink-0 [&_svg]:size-4", active && "text-de-brand-ink")}>{icon}</span>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {count !== undefined && (
          <span className="shrink-0 font-de-mono text-xs text-de-ink-subtle tabular-nums">{format.number(count)}</span>
        )}
      </button>
    </div>
  );
}

function Branch({
  nodes,
  depth,
  index,
  currentFolderId,
  expandedIds,
  onToggle,
  onOpenFolder,
}: {
  nodes: TreeNode[];
  depth: number;
  index: TreeIndex;
  currentFolderId: string | null;
  expandedIds: Set<string>;
  onToggle: (id: string) => void;
  onOpenFolder: (id: string | null) => void;
}) {
  const folders = nodes.filter((n) => n.type === "folder");
  return (
    <>
      {folders.map((folder) => {
        const subfolders = (folder.children ?? []).filter((c) => c.type === "folder");
        const expanded = expandedIds.has(folder.id);
        const active = currentFolderId === folder.id;
        return (
          <div key={folder.id} role="treeitem" aria-expanded={subfolders.length ? expanded : undefined} aria-selected={active}>
            <TreeRow
              label={folder.name}
              count={index.docCount.get(folder.id)}
              folderId={folder.id}
              depth={depth}
              active={active}
              expanded={expanded}
              hasChildren={subfolders.length > 0}
              onOpen={() => onOpenFolder(folder.id)}
              onToggle={() => onToggle(folder.id)}
              icon={expanded || active ? <FolderOpen strokeWidth={1.75} /> : <Folder strokeWidth={1.75} />}
            />
            {expanded && subfolders.length > 0 && (
              <div role="group">
                <Branch
                  nodes={subfolders}
                  depth={depth + 1}
                  index={index}
                  currentFolderId={currentFolderId}
                  expandedIds={expandedIds}
                  onToggle={onToggle}
                  onOpenFolder={onOpenFolder}
                />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

export function FolderTree({
  tree,
  index,
  loading,
  currentFolderId,
  expandedIds,
  onToggle,
  onOpenFolder,
  onCreateFolder,
}: {
  tree?: TreeNode[];
  index: TreeIndex;
  loading: boolean;
  currentFolderId: string | null;
  expandedIds: Set<string>;
  onToggle: (id: string) => void;
  onOpenFolder: (id: string | null) => void;
  onCreateFolder: () => void;
}) {
  const t = useTranslations();
  return (
    <aside
      aria-label={t("documents.explorer.tree.label")}
      className="flex min-h-0 w-[236px] shrink-0 flex-col overflow-hidden rounded-de-lg border border-de-border bg-de-surface font-de-sans"
    >
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <span className="pl-2 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">{t("documents.explorer.tree.label")}</span>
        <OrganizationPermissionGuard permission="folders.create">
          <button
            type="button"
            onClick={onCreateFolder}
            aria-label={t("documents.explorer.actions.newFolder")}
            className="grid size-7 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
          >
            <Plus className="size-4" strokeWidth={1.75} />
          </button>
        </OrganizationPermissionGuard>
      </div>
      <div role="tree" aria-label={t("documents.explorer.tree.treeLabel")} className="flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-2 pb-3">
        {loading ? (
          [0, 1, 2, 3, 4].map((i) => <SkeletonLine key={i} className="my-1 h-6 w-full" />)
        ) : (
          <>
            <TreeRow
              label={t("documents.explorer.tree.all")}
              count={index.totalDocs}
              folderId={null}
              depth={0}
              active={currentFolderId === null}
              onOpen={() => onOpenFolder(null)}
              icon={<FolderInput strokeWidth={1.75} />}
            />
            <Branch
              nodes={tree ?? []}
              depth={0}
              index={index}
              currentFolderId={currentFolderId}
              expandedIds={expandedIds}
              onToggle={onToggle}
              onOpenFolder={onOpenFolder}
            />
          </>
        )}
      </div>
      <p className="m-0 border-t border-de-border px-4 py-3 text-xs leading-4 text-de-ink-subtle">
        {t("documents.explorer.tree.dragHint")}
      </p>
    </aside>
  );
}
