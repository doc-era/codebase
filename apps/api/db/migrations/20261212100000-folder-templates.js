'use strict';

/**
 * Folder templates: default subfolders created inside each client folder
 * (customer_settings.client_folder_template) and inside each serviço folder
 * (service_flows.folder_template). A JSON array of names, [] when unused.
 */
const COLUMNS = [
  ['customer_settings', 'client_folder_template'],
  ['service_flows', 'folder_template'],
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const [table, column] of COLUMNS) {
        await queryInterface.addColumn(
          table,
          column,
          {
            type: Sequelize.JSONB,
            allowNull: false,
            defaultValue: Sequelize.literal("'[]'::jsonb"),
          },
          { transaction },
        );
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const [table, column] of [...COLUMNS].reverse()) {
        await queryInterface.removeColumn(table, column, { transaction });
      }
    });
  },
};
