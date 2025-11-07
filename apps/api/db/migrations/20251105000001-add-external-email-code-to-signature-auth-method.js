'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add 'external_email_code' value to existing signature_auth_method enum
    await queryInterface.sequelize.query(`
      ALTER TYPE signature_auth_method ADD VALUE IF NOT EXISTS 'external_email_code';
    `);
  },

  async down(queryInterface, Sequelize) {
    // Note: PostgreSQL doesn't support removing enum values directly
    // To rollback, we would need to recreate the enum type
    // For safety, we'll leave the enum value in place
    console.log(
      'Warning: Cannot remove enum value in PostgreSQL. Manual intervention required for rollback.',
    );
  },
};








