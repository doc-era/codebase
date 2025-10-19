'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add storage_bytes column to track current storage usage
    await queryInterface.addColumn('organizations', 'storage_bytes', {
      type: Sequelize.BIGINT,
      allowNull: false,
      defaultValue: 0,
      comment: 'Total storage used by organization in bytes',
    });

    // Add index for efficient queries
    await queryInterface.addIndex('organizations', ['storage_bytes'], {
      name: 'organizations_storage_bytes_idx',
    });

    // Add last_storage_sync_at to track when storage was last calculated
    await queryInterface.addColumn('organizations', 'last_storage_sync_at', {
      type: Sequelize.DATE,
      allowNull: true,
      comment: 'Timestamp of last storage calculation',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      'organizations',
      'organizations_storage_bytes_idx',
    );
    await queryInterface.removeColumn('organizations', 'last_storage_sync_at');
    await queryInterface.removeColumn('organizations', 'storage_bytes');
  },
};
