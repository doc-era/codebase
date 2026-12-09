import { QueryTypes, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { DocumentVisibility } from './document-visibility';

/**
 * What a user may see in an organization, by the same rule as the documents
 * page (see DocumentVisibility). Raw SQL so any module can use it without
 * importing the documents module's models. Deleted folders are included, as
 * they still restrict what was inside them. Not a member: nothing.
 */
export async function loadDocumentVisibility(
  sequelize: Sequelize,
  organizationId: string,
  userId: string,
  transaction?: Transaction,
): Promise<DocumentVisibility> {
  const [memberRows, folderRows] = await Promise.all([
    sequelize.query<{ department_id: string | null }>(
      `SELECT omd.department_id
         FROM organization_members m
         LEFT JOIN organization_member_departments omd ON omd.organization_member_id = m.id
        WHERE m.organization_id = :organizationId AND m.user_id = :userId`,
      {
        replacements: { organizationId, userId },
        type: QueryTypes.SELECT,
        transaction,
      },
    ),
    sequelize.query<{
      id: string;
      parent_folder_id: string | null;
      department_ids: string[] | null;
    }>(
      `SELECT f.id, f.parent_folder_id,
              array_remove(array_agg(fd.department_id), NULL) AS department_ids
         FROM document_folders f
         LEFT JOIN document_folder_departments fd ON fd.document_folder_id = f.id
        WHERE f.organization_id = :organizationId
        GROUP BY f.id`,
      {
        replacements: { organizationId },
        type: QueryTypes.SELECT,
        transaction,
      },
    ),
  ]);

  return new DocumentVisibility(
    // No rows: not a member of this organization, so nothing is visible.
    memberRows.length
      ? new Set(
          memberRows
            .map((r) => r.department_id)
            .filter((id): id is string => !!id),
        )
      : null,
    new Map(
      folderRows.map((f) => [
        f.id,
        {
          parentFolderId: f.parent_folder_id,
          departmentIds: f.department_ids ?? [],
        },
      ]),
    ),
  );
}

/**
 * Which of `documentIds` a user may see in an organization, by the same rule
 * as the documents page (see DocumentVisibility). Deleted documents and
 * folders are included in the check.
 */
export async function visibleDocumentIds(
  sequelize: Sequelize,
  organizationId: string,
  userId: string,
  documentIds: string[],
): Promise<Set<string>> {
  const visible = new Set<string>();
  const ids = [...new Set(documentIds)];
  if (!ids.length) return visible;

  const [visibility, docRows] = await Promise.all([
    loadDocumentVisibility(sequelize, organizationId, userId),
    sequelize.query<{
      id: string;
      folder_id: string | null;
      department_ids: string[] | null;
    }>(
      `SELECT d.id, d.folder_id,
              array_remove(array_agg(dd.department_id), NULL) AS department_ids
         FROM documents d
         LEFT JOIN document_departments dd ON dd.document_id = d.id
        WHERE d.organization_id = :organizationId AND d.id IN (:ids)
          AND d.purged_at IS NULL
        GROUP BY d.id`,
      { replacements: { organizationId, ids }, type: QueryTypes.SELECT },
    ),
  ]);

  for (const doc of docRows) {
    if (
      visibility.canSeeDocument({
        folderId: doc.folder_id,
        departmentIds: doc.department_ids ?? [],
      })
    ) {
      visible.add(doc.id);
    }
  }
  return visible;
}
