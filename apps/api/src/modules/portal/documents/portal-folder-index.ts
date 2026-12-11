import { QueryTypes } from 'sequelize';
import CustomerDocument from '../../../database/models/customer-document.model';
import { portalSharedDocumentsQuery } from './portal-shared-documents';
import type { PortalSharedLink } from './portal-shared-documents';

export type PortalFolderNode = {
  id: string;
  name: string;
  /** null = directly under the client's folder. */
  parentId: string | null;
  /** Shared documents in this folder's whole subtree. */
  sharedCount: number;
};

export type PortalFolderIndex = {
  /** The client's live folder, or null. */
  rootFolderId: string | null;
  /** Only folders under the root with at least one shared document in their subtree. */
  folders: Map<string, PortalFolderNode>;
  /** documentId -> visible folder id (null = root). */
  folderOfDocument: Map<string, string | null>;
};

type TreeRow = {
  id: string;
  name: string;
  parent_folder_id: string | null;
  depth: number;
};

// Folders nested deeper than this are not indexed: their documents fall back
// to the root. Also bounds the CTE and every ancestor walk against cycles.
const MAX_DEPTH = 50;

/**
 * What a client can navigate: the live subtree of its own folder, pruned to
 * folders that (transitively) hold something shared with it. The recursion
 * starts at the customer's `folder_id` and is scoped by organization and
 * `deleted_at IS NULL` at every level, so a sibling client's folder, or
 * anything trashed, is simply not in the index.
 */
export async function buildPortalFolderIndex(
  organizationId: string,
  customerId: string,
): Promise<PortalFolderIndex> {
  const rows = await CustomerDocument.sequelize!.query<TreeRow>(
    `WITH RECURSIVE tree AS (
       SELECT f.id, f.name, f.parent_folder_id, 0 AS depth
         FROM customers c
         JOIN document_folders f
           ON f.id = c.folder_id
          AND f.organization_id = :organizationId
          AND f.deleted_at IS NULL
        WHERE c.id = :customerId
          AND c.organization_id = :organizationId
       UNION ALL
       SELECT f.id, f.name, f.parent_folder_id, t.depth + 1
         FROM document_folders f
         JOIN tree t ON f.parent_folder_id = t.id
        WHERE f.organization_id = :organizationId
          AND f.deleted_at IS NULL
          AND t.depth < :maxDepth
     )
     SELECT id, name, parent_folder_id, depth FROM tree`,
    {
      type: QueryTypes.SELECT,
      replacements: { organizationId, customerId, maxDepth: MAX_DEPTH },
    },
  );

  const links = (await CustomerDocument.findAll(
    portalSharedDocumentsQuery(organizationId, customerId),
  )) as PortalSharedLink[];

  const folderOfDocument = new Map<string, string | null>();
  const folders = new Map<string, PortalFolderNode>();

  // The root is the depth-0 row. With a corrupted parent cycle the same
  // folder can come back deeper: keep its shallowest row.
  const root = rows.find((r) => Number(r.depth) === 0);
  const rootFolderId = root?.id ?? null;
  const byId = new Map<string, TreeRow>();
  for (const r of rows) {
    const seen = byId.get(r.id);
    if (!seen || Number(r.depth) < Number(seen.depth)) byId.set(r.id, r);
  }

  for (const link of links) {
    const folderId = link.document.folderId;
    const inTree = folderId && folderId !== rootFolderId && byId.has(folderId);
    folderOfDocument.set(link.document.id, inTree ? folderId : null);
    // Count the document in its folder and every ancestor below the root.
    let cursor = inTree ? folderId : null;
    const visited = new Set<string>();
    while (cursor && cursor !== rootFolderId && !visited.has(cursor)) {
      visited.add(cursor);
      const row = byId.get(cursor)!;
      const parentId =
        row.parent_folder_id &&
        row.parent_folder_id !== rootFolderId &&
        byId.has(row.parent_folder_id)
          ? row.parent_folder_id
          : null;
      const node: PortalFolderNode = folders.get(cursor) ?? {
        id: row.id,
        name: row.name,
        parentId,
        sharedCount: 0,
      };
      node.sharedCount += 1;
      folders.set(cursor, node);
      cursor = parentId;
    }
  }

  return { rootFolderId, folders, folderOfDocument };
}

/** Folder path from just under the root down to `folderId` (inclusive). */
export function portalBreadcrumb(
  index: PortalFolderIndex,
  folderId: string | null,
): Array<{ id: string; name: string }> {
  const trail: Array<{ id: string; name: string }> = [];
  let cursor = folderId;
  const visited = new Set<string>();
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const node = index.folders.get(cursor);
    if (!node) break;
    trail.unshift({ id: node.id, name: node.name });
    cursor = node.parentId;
  }
  return trail;
}
