'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const transaction = await queryInterface.sequelize.transaction();

    try {
      // Add new task type to enum
      await queryInterface.sequelize.query(
        `ALTER TYPE task_type_enum ADD VALUE 'extract_document_dates';`,
        { transaction },
      );

      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  },

  down: async (queryInterface, Sequelize) => {
    // Cannot remove values from ENUM in PostgreSQL
    // Would need to recreate the enum, which is complex and risky
    console.log(
      'WARNING: Cannot automatically rollback enum value addition. ' +
        'Manual intervention required if rollback is needed.',
    );
  },
};
