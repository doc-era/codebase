module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Add new task type to the enum
      await queryInterface.sequelize.query(
        `ALTER TYPE task_type_enum ADD VALUE 'send_document_notifications';`,
        { transaction },
      );
    });
  },

  down: async (queryInterface, Sequelize) => {
    // Note: PostgreSQL doesn't support removing enum values directly
    // This would require recreating the enum, which is complex
    // For development, you can drop and recreate the enum
    // For production, it's usually safer to leave the enum value
    throw new Error(
      'Reverting this migration requires manual intervention. ' +
        'PostgreSQL does not support removing enum values.',
    );
  },
};
