'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Add 'download_session' to the existing enum type
    await queryInterface.sequelize.query(`
      ALTER TYPE access_code_type ADD VALUE IF NOT EXISTS 'download_session';
    `);
  },

  async down(queryInterface, Sequelize) {
    // To rollback, we would need to recreate the enum type
    // For safety, we'll leave the enum value in place
    console.log(
      'Warning: Cannot remove enum value in PostgreSQL. Manual intervention required for rollback.',
    );
  },
};
