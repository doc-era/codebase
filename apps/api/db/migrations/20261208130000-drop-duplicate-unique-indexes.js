/**
 * Each of these columns has a UNIQUE constraint (`<table>_<column>_key`,
 * created by `unique: true` on the column) plus a standalone unique index
 * (created by `addIndex`) on exactly the same column, with no predicate.
 * The constraint's index already enforces uniqueness and serves lookups, so
 * the standalone one only costs writes and disk. No foreign key depends on
 * any of them.
 *
 * Constraint-backed and primary key indexes are never touched.
 *
 * CONCURRENTLY so production writes are not blocked; sequelize-cli does not
 * wrap migrations in a transaction, which CONCURRENTLY requires.
 */
const DUPLICATE_INDEXES = [
  ['admin_permission_sets', 'admin_permission_sets_name_unique', 'name'],
  ['admin_permissions', 'admin_permissions_name_unique', 'name'],
  ['admins', 'admins_email_unique', 'email'],
  ['biometric_verifications', 'biometric_verifications_token_idx', 'token'],
  ['organization_invitations', 'organization_invitations_token_idx', 'token'],
  ['organization_permissions', 'organization_permissions_name_unique', 'name'],
  ['products', 'products_slug_idx', 'slug'],
  [
    'signature_request_decrypted_files',
    'signature_request_decrypted_files_request_id_unique',
    'signature_request_id',
  ],
  ['storage_files', 'storage_files_key_unique', 'key'],
  ['subscriptions', 'subscriptions_organization_id_idx', 'organization_id'],
  ['task_workers', 'task_workers_worker_name_unique', 'worker_name'],
  ['users', 'users_email_unique', 'email'],
  ['users', 'users_phone_unique', 'phone'],
];

module.exports = {
  up: async (queryInterface) => {
    for (const [, indexName] of DUPLICATE_INDEXES) {
      await queryInterface.sequelize.query(
        `DROP INDEX CONCURRENTLY IF EXISTS "${indexName}"`,
      );
    }
  },

  down: async (queryInterface) => {
    for (const [table, indexName, column] of DUPLICATE_INDEXES) {
      await queryInterface.sequelize.query(
        `CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS "${indexName}"
           ON "${table}" ("${column}")`,
      );
    }
  },
};
