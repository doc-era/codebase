import { Op, WhereOperators, literal } from 'sequelize';

/**
 * Documents purged from the trash but kept because they were sent for
 * signature (documents.purged_at). They keep deleted_at, so everything that
 * hides trashed documents hides them too; this is for the few lookups that
 * reach a document through another table (signature requests, batches) and
 * would otherwise still show it.
 */
export const PURGED_DOCUMENT_IDS_SQL =
  '(SELECT id FROM documents WHERE purged_at IS NOT NULL)';

/** `where: { documentId: notPurgedDocument() }` */
export const notPurgedDocument = (): WhereOperators => ({
  [Op.notIn]: literal(PURGED_DOCUMENT_IDS_SQL),
});

/** Versions purged on their own or with their document. */
export const PURGED_VERSION_IDS_SQL =
  '(SELECT id FROM document_versions WHERE purged_at IS NOT NULL)';

/** `where: { documentVersionId: notPurgedVersion() }` */
export const notPurgedVersion = (): WhereOperators => ({
  [Op.notIn]: literal(PURGED_VERSION_IDS_SQL),
});

/**
 * Signature requests the organization can still reach: neither the document
 * nor the version they were made on is purged. Spread into a `where`.
 */
export const reachableSignatureRequest = () => ({
  documentId: notPurgedDocument(),
  documentVersionId: notPurgedVersion(),
});

/**
 * Storage files kept only for purged versions (the version's own file, and
 * the signed / decrypted copies made from it). They stay in S3 as evidence,
 * but the organization deleted them, so they are not counted in its storage
 * (usage page, trial limit, Stripe metered billing).
 */
export const PURGED_STORAGE_FILE_IDS_SQL = `(
  SELECT v.storage_file_id FROM document_versions v
   WHERE v.purged_at IS NOT NULL
  UNION ALL
  SELECT s.storage_file_id FROM signed_document_versions s
    JOIN document_versions v ON v.id = s.original_version_id
   WHERE v.purged_at IS NOT NULL
  UNION ALL
  SELECT f.storage_file_id FROM signature_request_decrypted_files f
    JOIN document_versions v ON v.id = f.original_version_id
   WHERE v.purged_at IS NOT NULL
)`;

/** `where: { id: notPurgedStorageFile() }` */
export const notPurgedStorageFile = (): WhereOperators => ({
  [Op.notIn]: literal(PURGED_STORAGE_FILE_IDS_SQL),
});
