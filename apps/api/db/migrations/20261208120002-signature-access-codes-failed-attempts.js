'use strict';

/**
 * Counts wrong guesses against a signing/download code so the code can be
 * invalidated after too many failures.
 */
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('signature_access_codes', 'failed_attempts', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('signature_access_codes', 'failed_attempts');
  },
};
