/**
 * Folder names were unique per (organization, parent) including trashed
 * folders, so a folder in the trash kept its name for 30 days: creating,
 * renaming or moving a folder to that name failed with a raw unique
 * violation (500). Only live folders hold a name now.
 *
 * The new index is less strict than the old constraint, so building it
 * cannot fail on existing data. CONCURRENTLY so production writes are not blocked;
 * sequelize-cli does not wrap migrations in a transaction.
 */
module.exports = {
  up: async (queryInterface) => {
    await queryInterface.sequelize.query(
      `CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS document_folders_org_parent_name_live_unique
         ON document_folders (organization_id, parent_folder_id, name)
         WHERE deleted_at IS NULL`,
    );
    await queryInterface.sequelize.query(
      `ALTER TABLE document_folders
         DROP CONSTRAINT IF EXISTS document_folders_org_parent_name_unique`,
    );
  },

  // Fails if two folders (live or trashed) now share a name in a parent.
  down: async (queryInterface) => {
    await queryInterface.addConstraint('document_folders', {
      fields: ['organization_id', 'parent_folder_id', 'name'],
      type: 'unique',
      name: 'document_folders_org_parent_name_unique',
    });
    await queryInterface.sequelize.query(
      'DROP INDEX CONCURRENTLY IF EXISTS document_folders_org_parent_name_live_unique',
    );
  },
};
