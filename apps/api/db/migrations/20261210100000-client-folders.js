'use strict';

/**
 * Client and service folders: per-organization settings (customer_settings)
 * plus a folder_id on customers and customer_service_flows pointing at the
 * document folder created for them. Folders are optional: ON DELETE SET NULL.
 */
const FOLDER_TABLES = ['customers', 'customer_service_flows'];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'customer_settings',
        {
          organization_id: {
            type: Sequelize.UUID,
            primaryKey: true,
            allowNull: false,
            references: { model: 'organizations', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'CASCADE',
          },
          client_folders_enabled: {
            type: Sequelize.BOOLEAN,
            allowNull: false,
            defaultValue: false,
          },
          client_folders_parent_folder_id: {
            type: Sequelize.UUID,
            allowNull: true,
            references: { model: 'document_folders', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
          },
          created_at: { type: Sequelize.DATE, allowNull: false },
          updated_at: { type: Sequelize.DATE, allowNull: false },
        },
        { transaction },
      );

      for (const table of FOLDER_TABLES) {
        await queryInterface.addColumn(
          table,
          'folder_id',
          {
            type: Sequelize.UUID,
            allowNull: true,
            references: { model: 'document_folders', key: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
          },
          { transaction },
        );
        await queryInterface.addIndex(table, ['folder_id'], {
          name: `${table}_folder_id_idx`,
          transaction,
        });
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const table of FOLDER_TABLES) {
        await queryInterface.removeIndex(table, `${table}_folder_id_idx`, {
          transaction,
        });
        await queryInterface.removeColumn(table, 'folder_id', { transaction });
      }
      await queryInterface.dropTable('customer_settings', { transaction });
    });
  },
};
