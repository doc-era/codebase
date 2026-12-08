import OrganizationDepartment from '../../database/models/organization-department.model';

/**
 * Who can see a document or folder. Same rule as the documents page
 * (GetFolderTreeUseCase): an item is visible when it has no departments or
 * shares one with the member, AND every folder above it passes the same test.
 * Deleted folders count too. Used by the trash and by file links.
 */
export type FolderNode = {
  parentFolderId: string | null;
  departmentIds: string[];
};

export class DocumentVisibility {
  private readonly memo = new Map<string, boolean>();

  constructor(
    private readonly memberDepartmentIds: ReadonlySet<string> | null,
    private readonly folders: ReadonlyMap<string, FolderNode>,
  ) {}

  private passes(departmentIds: string[]) {
    if (!this.memberDepartmentIds) return false; // not a member: nothing
    return (
      departmentIds.length === 0 ||
      departmentIds.some((id) => this.memberDepartmentIds!.has(id))
    );
  }

  canSeeFolder(folderId: string | null): boolean {
    if (!this.memberDepartmentIds) return false;
    if (!folderId) return true; // organization root
    const cached = this.memo.get(folderId);
    if (cached !== undefined) return cached;

    // Walk up iteratively; a guard stops on a corrupt parent cycle.
    const chain: string[] = [];
    const seen = new Set<string>();
    let current: string | null = folderId;
    let result = true;
    while (current) {
      const known = this.memo.get(current);
      if (known !== undefined) {
        result = known;
        break;
      }
      if (seen.has(current)) {
        result = false;
        break;
      }
      seen.add(current);
      const node = this.folders.get(current);
      // A folder gone from the database (hard-deleted) no longer restricts.
      if (!node) break;
      chain.push(current);
      if (!this.passes(node.departmentIds)) {
        result = false;
        break;
      }
      current = node.parentFolderId;
    }
    // Every folder walked shares the outcome: a failure anywhere above hides
    // them all, and success means the whole chain passed.
    for (const id of chain) this.memo.set(id, result);
    return result;
  }

  canSeeDocument(doc: { folderId: string | null; departmentIds: string[] }) {
    return this.passes(doc.departmentIds) && this.canSeeFolder(doc.folderId);
  }

  /**
   * The same rule as a SQL condition, so lists can filter and paginate in
   * the database. `documentId` / `folderId` are the (quoted) columns of the
   * document row; `escape` quotes a value (sequelize.escape).
   */
  documentSql(
    columns: { documentId: string; folderId: string },
    escape: (value: string) => string,
  ): string {
    if (!this.memberDepartmentIds) return 'FALSE';
    const hidden = this.hiddenFolderIds();
    const folderOk = hidden.length
      ? `(${columns.folderId} IS NULL OR ${columns.folderId} NOT IN (${hidden.map(escape).join(', ')}))`
      : 'TRUE';
    return `(${departmentAccessSql(columns.documentId, [...this.memberDepartmentIds], escape)} AND ${folderOk})`;
  }

  /** SQL condition for `canSeeFolder` on a folder id column. */
  folderSql(folderIdColumn: string, escape: (value: string) => string) {
    if (!this.memberDepartmentIds) return 'FALSE';
    const hidden = this.hiddenFolderIds();
    return hidden.length
      ? `(${folderIdColumn} NOT IN (${hidden.map(escape).join(', ')}))`
      : 'TRUE';
  }

  /** Known folders the member cannot see (themselves or through a parent). */
  private hiddenFolderIds(): string[] {
    return [...this.folders.keys()].filter((id) => !this.canSeeFolder(id));
  }
}

/**
 * SQL condition: the document has no departments, or one of `departmentIds`.
 * Matches the `departments` include (join table + existing department).
 */
export function departmentAccessSql(
  documentIdColumn: string,
  departmentIds: string[],
  escape: (value: string) => string,
): string {
  const linked = `SELECT 1 FROM document_departments dd
      JOIN organization_departments od ON od.id = dd.department_id
     WHERE dd.document_id = ${documentIdColumn}`;
  const shared = departmentIds.length
    ? ` OR EXISTS (${linked} AND dd.department_id IN (${departmentIds.map(escape).join(', ')}))`
    : '';
  return `(NOT EXISTS (${linked})${shared})`;
}

/** Include for rows that will be checked with `canSeeDocument`. */
export const departmentsInclude = () => ({
  model: OrganizationDepartment,
  as: 'departments',
  through: { attributes: [] },
  attributes: ['id'],
});

export const departmentIdsOf = (row: {
  departments?: OrganizationDepartment[];
}) => (row.departments ?? []).map((d) => d.id);
