'use strict';

const { randomUUID } = require('node:crypto');

/**
 * Trashed documents that were sent for signature can't be hard-deleted
 * (signature_requests.document_version_id is ON DELETE RESTRICT, and the
 * requests are signing evidence). Purging them from the trash now marks them
 * purged instead: purged_at / purged_by_user_id on documents and
 * document_versions. Rows and S3 objects are kept; the app hides them from
 * every org route. Existing rows stay NULL (not purged).
 *
 * Also adds the back-office permission to restore a purged document into its
 * organization's trash, granted to the Super Admin set.
 */
const PERMISSION = 'organizations.restore_documents';
const TABLES = ['documents', 'document_versions'];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const table of TABLES) {
        await queryInterface.addColumn(
          table,
          'purged_at',
          { type: Sequelize.DATE, allowNull: true },
          { transaction },
        );
        await queryInterface.addColumn(
          table,
          'purged_by_user_id',
          {
            type: Sequelize.UUID,
            allowNull: true,
            references: { model: 'users', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
          },
          { transaction },
        );
        // Only purged rows are indexed (the back-office list, the trash
        // filter); the column is NULL for everything else.
        await queryInterface.addIndex(table, ['purged_at'], {
          name: `${table}_purged_at_idx`,
          where: { purged_at: { [Sequelize.Op.ne]: null } },
          transaction,
        });
      }

      const now = new Date();
      const permissionId = randomUUID();
      await queryInterface.bulkInsert(
        'admin_permissions',
        [
          {
            id: permissionId,
            name: PERMISSION,
            description:
              'Restore purged documents (kept because they were sent for signature) to the organization trash',
            resource: 'organizations',
            action: 'restore_documents',
            created_at: now,
            updated_at: now,
          },
        ],
        { transaction },
      );
      const [superAdminSet] = await queryInterface.sequelize.query(
        "SELECT id FROM admin_permission_sets WHERE name = 'Super Admin'",
        { transaction, type: Sequelize.QueryTypes.SELECT },
      );
      if (superAdminSet) {
        await queryInterface.bulkInsert(
          'admin_permission_sets_permissions',
          [
            {
              id: randomUUID(),
              permission_set_id: superAdminSet.id,
              permission_id: permissionId,
              created_at: now,
            },
          ],
          { transaction },
        );
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `DELETE FROM admin_permission_sets_permissions
          WHERE permission_id IN (SELECT id FROM admin_permissions WHERE name = :name)`,
        { replacements: { name: PERMISSION }, transaction },
      );
      await queryInterface.bulkDelete(
        'admin_permissions',
        { name: PERMISSION },
        { transaction },
      );
      for (const table of TABLES) {
        await queryInterface.removeIndex(table, `${table}_purged_at_idx`, {
          transaction,
        });
        await queryInterface.removeColumn(table, 'purged_by_user_id', {
          transaction,
        });
        await queryInterface.removeColumn(table, 'purged_at', { transaction });
      }
    });
  },
};
