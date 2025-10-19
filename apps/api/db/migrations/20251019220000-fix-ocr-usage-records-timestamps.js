'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Fix the created_at column to use proper default
    await queryInterface.changeColumn('ocr_usage_records', 'created_at', {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    });

    // Add updated_at column since timestamps: false but we might want it
    await queryInterface.addColumn('ocr_usage_records', 'updated_at', {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
    });
  },

  down: async (queryInterface, Sequelize) => {
    // Remove updated_at
    await queryInterface.removeColumn('ocr_usage_records', 'updated_at');

    // Revert created_at back to NOW
    await queryInterface.changeColumn('ocr_usage_records', 'created_at', {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.NOW,
    });
  },
};
