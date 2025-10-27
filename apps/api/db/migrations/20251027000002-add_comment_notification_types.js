'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add new comment notification types to the enum
    await queryInterface.sequelize.query(`
      ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'comment_mention';
      ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'comment_reply';
      ALTER TYPE notification_type_enum ADD VALUE IF NOT EXISTS 'comment_resolved';
    `);
  },

  async down(queryInterface, Sequelize) {
    // Note: PostgreSQL doesn't support removing enum values easily
    // This is a placeholder - in production, you might want to handle this differently
    console.log(
      'Warning: PostgreSQL does not support removing enum values. Manual intervention required if rollback is needed.',
    );
  },
};

