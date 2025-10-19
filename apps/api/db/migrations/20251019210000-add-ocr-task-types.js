'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Add new task types to the enum
    await queryInterface.sequelize.query(`
      ALTER TYPE task_type_enum ADD VALUE IF NOT EXISTS 'process_document_ocr';
    `);

    await queryInterface.sequelize.query(`
      ALTER TYPE task_type_enum ADD VALUE IF NOT EXISTS 'sync_ocr_usage_to_stripe';
    `);
  },

  down: async (queryInterface, Sequelize) => {
    // Note: PostgreSQL doesn't support removing values from enums directly
    // You would need to recreate the enum type and all dependent objects
    // For now, we'll leave this empty as it's a destructive operation
    console.log(
      'Cannot remove enum values in PostgreSQL without recreating the type',
    );
  },
};
