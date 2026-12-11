"use client";

import { type MouseEvent, useMemo, useState } from "react";
import { useElementWidth } from "@/hooks/use-element-width";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { format } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { ChevronRight, FileText, Folder, FolderPlus, MoreHorizontal, Pencil, Search, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/de";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import type { TreeNode } from "@/types/document";
import type { TreeIndex } from "./tree-utils";
import { describeDeadline, formatFileSize, nextDeadline } from "./tree-utils";
import { dropId } from "./FolderTree";
import { contentCreatorName } from "@/lib/content-creator";

type DeadlineFilter = "all" | "overdue" | "next30" | "none";

export type RowActions = {
  onOpenFolder: (id: string) => void;
  onSelectDocument: (id: string) => void;
  onEdit: (node: TreeNode) => void;
  onDelete: (node: TreeNode) => void;
};

/**
 * Columns are chosen by the width the list actually gets (it shares the row
 * with the folder tree and, on wide screens, the details panel), so the table
 * never needs a horizontal scroll. Below LIST_BELOW it becomes the stacked list.
 */
const LIST_BELOW = 520;
type Columns = { updated: boolean; departments: boolean };
function columnsFor(width: number): Columns {
  return { updated: width >= 660, departments: width >= 820 };
}

function DeadlineCell({ node }: { node: TreeNode }) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const next = nextDeadline(node);
  if (!next) return <span className="text-[13px] text-de-ink-subtle">{t("documents.explorer.contents.noDeadline")}</span>;
  const tone = next.daysUntil < 0 ? "danger" : next.daysUntil <= 7 ? "warning" : "neutral";
  return (
    <span title={`${next.date.label} · ${format(new Date(`${next.date.date}T00:00:00`), "P", { locale: dateLocale })}`}>
      <Badge tone={tone}>{describeDeadline(next.daysUntil, t)}</Badge>
    </span>
  );
}

function RowMenu({ node, actions }: { node: TreeNode; actions: RowActions }) {
  const t = useTranslations();
  const isFolder = node.type === "folder";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("documents.explorer.contents.rowActions", { name: node.name })}
          className="grid size-8 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
        >
          <MoreHorizontal className="size-4" strokeWidth={1.75} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 font-de-sans">
        <DropdownMenuItem onClick={() => (isFolder ? actions.onOpenFolder(node.id) : actions.onSelectDocument(node.id))}>
          {isFolder ? <Folder className="mr-2 size-4" /> : <FileText className="mr-2 size-4" />}
          {isFolder ? t("documents.explorer.actions.openFolder") : t("documents.explorer.actions.viewDetails")}
        </DropdownMenuItem>
        <OrganizationPermissionGuard permission={isFolder ? "folders.edit" : "documents.edit"}>
          <DropdownMenuItem onClick={() => actions.onEdit(node)}>
            <Pencil className="mr-2 size-4" />
            {t("documents.explorer.actions.edit")}
          </DropdownMenuItem>
        </OrganizationPermissionGuard>
        <OrganizationPermissionGuard permission={isFolder ? "folders.delete" : "documents.delete"}>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => actions.onDelete(node)} className="text-de-danger focus:text-de-danger">
            <Trash2 className="mr-2 size-4" />
            {t("documents.explorer.actions.delete")}
          </DropdownMenuItem>
        </OrganizationPermissionGuard>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NameCell({
  node,
  index,
  actions,
  selected,
}: {
  node: TreeNode;
  index: TreeIndex;
  actions: RowActions;
  selected: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const isFolder = node.type === "folder";
  const meta = isFolder
    ? t("documents.explorer.page.documentsCount", { count: index.docCount.get(node.id) ?? 0 })
    : [
        node.latestVersion && `v${node.latestVersion.versionNumber}`,
        formatFileSize(node.latestVersion?.storageFile.size, locale),
        node.createdBy && contentCreatorName(node.createdBy),
      ]
        .filter(Boolean)
        .join(" · ");
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-de-sm [&_svg]:size-4",
          isFolder ? "bg-de-brand-soft text-de-brand-ink" : "bg-de-surface-sunken text-de-ink-muted"
        )}
        aria-hidden="true"
      >
        {isFolder ? <Folder strokeWidth={1.75} /> : <FileText strokeWidth={1.75} />}
      </span>
      <div className="min-w-0">
        <button
          type="button"
          onClick={() => (isFolder ? actions.onOpenFolder(node.id) : actions.onSelectDocument(node.id))}
          aria-pressed={isFolder ? undefined : selected}
          className="max-w-full truncate rounded-de-xs text-left font-medium text-de-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
        >
          {node.name}
        </button>
        <div className="truncate text-xs leading-4 text-de-ink-subtle">{meta}</div>
      </div>
    </div>
  );
}

/**
 * Clicking anywhere on a row opens it (folder) or shows its details (document).
 * Clicks on the row's own controls, and on anything portalled out of it (menus),
 * are left to those controls. Keyboard users still have the name button.
 */
function rowClickHandler(node: TreeNode, actions: RowActions) {
  return (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (!e.currentTarget.contains(target)) return;
    if (target.closest("button, a, input, select, textarea, [role='menuitem']")) return;
    if (window.getSelection()?.toString()) return;
    if (node.type === "folder") actions.onOpenFolder(node.id);
    else actions.onSelectDocument(node.id);
  };
}

/** A row that can be dragged; folder rows also accept drops. */
function useRowDnd(node: TreeNode) {
  const drag = useDraggable({ id: `drag:${node.id}`, data: { type: node.type, id: node.id, name: node.name } });
  const drop = useDroppable({
    id: dropId(node.id, "row"),
    data: { folderId: node.id },
    disabled: node.type !== "folder",
  });
  return {
    ref: (el: HTMLElement | null) => {
      drag.setNodeRef(el);
      drop.setNodeRef(el);
    },
    // Pointer listeners only, so the row stays a plain table row for assistive tech.
    // Same behaviour as the old tree: moving is drag-and-drop only.
    dragProps: drag.listeners ?? {},
    isDragging: drag.isDragging,
    isOver: drop.isOver,
  };
}

function TableRow({
  node,
  index,
  actions,
  selected,
  columns,
}: {
  node: TreeNode;
  index: TreeIndex;
  actions: RowActions;
  selected: boolean;
  columns: Columns;
}) {
  const t = useTranslations();
  const dnd = useRowDnd(node);
  const dateLocale = useDateFnsLocale();
  const isFolder = node.type === "folder";
  return (
    <tr
      ref={dnd.ref}
      {...dnd.dragProps}
      onClick={rowClickHandler(node, actions)}
      className={cn(
        "cursor-pointer border-t border-de-border hover:bg-de-surface-hover",
        selected && "bg-de-brand-soft hover:bg-de-brand-soft",
        dnd.isDragging && "opacity-40",
        dnd.isOver && "bg-de-brand-soft ring-2 ring-de-focus-ring ring-inset"
      )}
    >
      <td className="h-12 px-4">
        <NameCell node={node} index={index} actions={actions} selected={selected} />
      </td>
      {columns.departments && (
        <td className="truncate px-4 text-[13px] text-de-ink-muted">
          {node.departments.length ? node.departments.map((d) => d.name).join(", ") : t("documents.explorer.contents.allDepartments")}
        </td>
      )}
      <td className="px-4 whitespace-nowrap">{!isFolder && <DeadlineCell node={node} />}</td>
      {columns.updated && (
        <td className="px-4 text-[13px] whitespace-nowrap text-de-ink-muted tabular-nums">
          {format(new Date(node.updatedAt), "P", { locale: dateLocale })}
        </td>
      )}
      <td className="w-12 pr-3">
        <RowMenu node={node} actions={actions} />
      </td>
    </tr>
  );
}

function ListRow({ node, index, actions, selected }: { node: TreeNode; index: TreeIndex; actions: RowActions; selected: boolean }) {
  const isFolder = node.type === "folder";
  return (
    <li
      onClick={rowClickHandler(node, actions)}
      className={cn(
        "flex cursor-pointer items-center gap-3 border-t border-de-border px-4 py-3 first:border-t-0 hover:bg-de-surface-hover",
        selected && "bg-de-brand-soft hover:bg-de-brand-soft"
      )}
    >
      <div className="min-w-0 flex-1">
        <NameCell node={node} index={index} actions={actions} selected={selected} />
        {!isFolder && (
          <div className="mt-1.5 pl-11">
            <DeadlineCell node={node} />
          </div>
        )}
      </div>
      {isFolder ? (
        <ChevronRight className="size-4 shrink-0 text-de-ink-subtle" aria-hidden="true" />
      ) : (
        <RowMenu node={node} actions={actions} />
      )}
    </li>
  );
}

const selectClass =
  "de-select h-8 rounded-de-sm border border-de-border-strong bg-de-surface px-2.5 text-[13px] font-medium text-de-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring";

export function FolderContents({
  items,
  index,
  actions,
  selectedId,
  compact,
  onUpload,
  onCreateFolder,
}: {
  items: TreeNode[];
  index: TreeIndex;
  actions: RowActions;
  selectedId: string | null;
  compact: boolean;
  onUpload: () => void;
  onCreateFolder: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("all");
  const [deadline, setDeadline] = useState<DeadlineFilter>("all");

  const departments = useMemo(() => {
    const names = new Set<string>();
    items.forEach((n) => n.departments.forEach((d) => names.add(d.name)));
    return [...names].sort((a, b) => a.localeCompare(b, locale));
  }, [items, locale]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(locale);
    const filtering = department !== "all" || deadline !== "all";
    const rows = items.filter((node) => {
      if (q && !node.name.toLocaleLowerCase(locale).includes(q)) return false;
      if (!filtering) return true;
      // Filters describe documents; folders are hidden while they are on.
      if (node.type === "folder") return false;
      if (department !== "all" && !node.departments.some((d) => d.name === department)) return false;
      const next = nextDeadline(node);
      if (deadline === "overdue") return !!next && next.daysUntil < 0;
      if (deadline === "next30") return !!next && next.daysUntil >= 0 && next.daysUntil <= 30;
      if (deadline === "none") return !next;
      return true;
    });
    return [
      ...rows.filter((n) => n.type === "folder").sort((a, b) => a.name.localeCompare(b.name, locale)),
      ...rows.filter((n) => n.type === "document").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    ];
  }, [items, query, department, deadline, locale]);

  const [measureRef, width] = useElementWidth<HTMLElement>();
  // Until measured, keep the page's own breakpoint so the first paint matches.
  const asList = compact || (width > 0 && width < LIST_BELOW);
  const columns = columnsFor(width);

  const isEmptyFolder = items.length === 0;
  const hasFilters = query !== "" || department !== "all" || deadline !== "all";

  return (
    <section
      ref={measureRef}
      aria-label={t("documents.explorer.contents.label")}
      className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-de-lg border border-de-border bg-de-surface font-de-sans text-sm text-de-ink"
    >
      {!isEmptyFolder && (
        <div className="flex flex-wrap items-center gap-2 border-b border-de-border px-4 py-3">
          <label className="relative flex min-w-[180px] flex-[1_1_200px] items-center sm:max-w-[300px]">
            <span className="sr-only">{t("documents.explorer.contents.searchInFolder")}</span>
            <Search className="pointer-events-none absolute left-2.5 size-4 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
            <input
              id="busca-pasta"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("documents.explorer.contents.searchInFolder")}
              className="h-8 w-full rounded-de-sm border border-de-border-strong bg-de-surface pr-2.5 pl-8 text-[13px] text-de-ink placeholder:text-de-ink-subtle focus:border-de-focus-ring focus:outline-2 focus:outline-offset-0 focus:outline-de-focus-ring"
            />
          </label>
          {departments.length > 0 && (
            <select aria-label={t("documents.explorer.contents.filterDepartment")} value={department} onChange={(e) => setDepartment(e.target.value)} className={selectClass}>
              <option value="all">{t("documents.explorer.contents.allDepartmentsOption")}</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label={t("documents.explorer.contents.filterDeadline")}
            value={deadline}
            onChange={(e) => setDeadline(e.target.value as DeadlineFilter)}
            className={selectClass}
          >
            <option value="all">{t("documents.explorer.contents.anyDeadline")}</option>
            <option value="overdue">{t("documents.explorer.contents.overdue")}</option>
            <option value="next30">{t("documents.explorer.contents.next30")}</option>
            <option value="none">{t("documents.explorer.contents.noDeadline")}</option>
          </select>
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                setDepartment("all");
                setDeadline("all");
              }}
            >
              {t("documents.explorer.contents.clearFilters")}
            </Button>
          )}
          <span className="ml-auto font-de-mono text-xs text-de-ink-subtle tabular-nums">
            {t("documents.explorer.contents.itemCount", { count: filtered.length })}
          </span>
        </div>
      )}

      {isEmptyFolder ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="flex w-full max-w-[560px] flex-col items-center gap-3 rounded-de-lg border-[1.5px] border-dashed border-de-border-strong px-6 py-12 text-center">
            <span className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
              <Upload className="size-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">{t("documents.explorer.contents.emptyTitle")}</h2>
            <p className="m-0 max-w-[42ch] text-de-ink-muted">{t("documents.explorer.contents.emptyHint")}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <OrganizationPermissionGuard permission="documents.create">
                <Button variant="primary" onClick={onUpload}>
                  <Upload strokeWidth={1.75} aria-hidden="true" />
                  {t("documents.explorer.actions.uploadDocument")}
                </Button>
              </OrganizationPermissionGuard>
              <OrganizationPermissionGuard permission="folders.create">
                <Button variant="secondary" onClick={onCreateFolder}>
                  <FolderPlus strokeWidth={1.75} aria-hidden="true" />
                  {t("documents.explorer.actions.createSubfolder")}
                </Button>
              </OrganizationPermissionGuard>
            </div>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <p className="m-0 px-6 py-12 text-center text-de-ink-muted">{t("documents.explorer.contents.noMatches")}</p>
      ) : asList ? (
        <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-0">
          {filtered.map((node) => (
            <ListRow key={node.id} node={node} index={index} actions={actions} selected={node.id === selectedId} />
          ))}
        </ul>
      ) : (
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
          {/* table-fixed: the name column takes what is left and truncates. */}
          <table className="w-full table-fixed border-collapse text-sm">
            <thead className="sticky top-0 z-10 bg-de-surface-sunken">
              <tr className="text-left text-[11px] leading-4 font-semibold tracking-[0.06em] whitespace-nowrap text-de-ink-muted uppercase">
                <th className="px-4 py-2.5">{t("documents.explorer.contents.columnName")}</th>
                {columns.departments && <th className="w-[160px] px-4 py-2.5">{t("documents.explorer.contents.columnDepartments")}</th>}
                <th className="w-[148px] px-4 py-2.5">{t("documents.explorer.contents.columnDeadline")}</th>
                {columns.updated && <th className="w-[120px] px-4 py-2.5">{t("documents.explorer.contents.columnUpdated")}</th>}
                <th className="w-14 px-4 py-2.5">
                  <span className="sr-only">{t("documents.explorer.contents.columnActions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((node) => (
                <TableRow
                  key={node.id}
                  node={node}
                  index={index}
                  actions={actions}
                  selected={node.id === selectedId}
                  columns={columns}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
