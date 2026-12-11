import { differenceInCalendarDays } from "date-fns";
import { parseDate } from "@/lib/baseUtils";
import type { Translate } from "@/i18n/translate";
import type { DocumentDate, TreeNode } from "@/types/document";

export type TreeIndex = {
  byId: Map<string, TreeNode>;
  parentOf: Map<string, string | null>;
  /** Documents inside a folder, counting subfolders. */
  docCount: Map<string, number>;
  totalDocs: number;
};

export function buildTreeIndex(tree: TreeNode[] | undefined): TreeIndex {
  const byId = new Map<string, TreeNode>();
  const parentOf = new Map<string, string | null>();
  const docCount = new Map<string, number>();

  const walk = (nodes: TreeNode[], parent: string | null): number => {
    let docs = 0;
    for (const node of nodes) {
      byId.set(node.id, node);
      parentOf.set(node.id, parent);
      if (node.type === "document") {
        docs += 1;
      } else {
        const inside = walk(node.children ?? [], node.id);
        docCount.set(node.id, inside);
        docs += inside;
      }
    }
    return docs;
  };

  const totalDocs = walk(tree ?? [], null);
  return { byId, parentOf, docCount, totalDocs };
}

/** Folders from the root down to `id` (inclusive when `id` is a folder). */
export function folderPath(index: TreeIndex, id: string | null): TreeNode[] {
  const path: TreeNode[] = [];
  let current = id;
  while (current) {
    const node = index.byId.get(current);
    if (!node) break;
    if (node.type === "folder") path.unshift(node);
    current = index.parentOf.get(current) ?? null;
  }
  return path;
}

export type Deadline = { date: DocumentDate; daysUntil: number };

/** The earliest unresolved date of a document (overdue ones come first). */
export function nextDeadline(node: TreeNode, today = new Date()): Deadline | null {
  const open = (node.dates ?? []).filter((d) => !d.resolved);
  if (open.length === 0) return null;
  const earliest = open.reduce((a, b) => (a.date <= b.date ? a : b));
  return { date: earliest, daysUntil: differenceInCalendarDays(parseDate(earliest.date), today) };
}

export function describeDeadline(daysUntil: number, t: Translate) {
  if (daysUntil < -1) return t("documents.explorer.deadline.overdueDays", { days: Math.abs(daysUntil) });
  if (daysUntil === -1) return t("documents.explorer.deadline.yesterday");
  if (daysUntil === 0) return t("documents.explorer.deadline.today");
  if (daysUntil === 1) return t("documents.explorer.deadline.tomorrow");
  if (daysUntil <= 60) return t("documents.explorer.deadline.inDays", { days: daysUntil });
  return t("documents.explorer.deadline.inMonths", { months: Math.round(daysUntil / 30) });
}

export function formatFileSize(bytes: number | undefined, locale: string) {
  if (!bytes) return "";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: value < 10 && i > 0 ? 1 : 0 }).format(value)} ${units[i]}`;
}

/** Short label for the file type tile: "PDF", "DOCX"… */
export function fileKind(node: TreeNode, t: Translate) {
  const name = node.latestVersion?.storageFile.originalName ?? "";
  const ext = name.includes(".") ? name.split(".").pop() : "";
  return (ext || t("documents.explorer.fileKindFallback")).slice(0, 4).toUpperCase();
}
