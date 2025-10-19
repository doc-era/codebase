'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add organization_id to storage_files for easier tracking
    await queryInterface.addColumn('storage_files', 'organization_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: {
        model: 'organizations',
        key: 'id',
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
      comment: 'Organization that owns this file',
    });

    // Add index for efficient organization storage queries
    await queryInterface.addIndex('storage_files', ['organization_id'], {
      name: 'storage_files_organization_id_idx',
    });

    // Backfill organization_id from uploaded_by -> users -> organization_members
    // This is a one-time operation for existing files
    await queryInterface.sequelize.query(`
      UPDATE storage_files sf
      SET organization_id = (
        SELECT om.organization_id
        FROM users u
        JOIN organization_members om ON om.user_id = u.id
        WHERE u.id = sf.uploaded_by
        LIMIT 1
      )
      WHERE sf.uploaded_by IS NOT NULL
      AND sf.organization_id IS NULL;
    `);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      'storage_files',
      'storage_files_organization_id_idx',
    );
    await queryInterface.removeColumn('storage_files', 'organization_id');
  },
};
