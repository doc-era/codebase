'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Increase access_code field length from 6 to 64 to support session tokens
    await queryInterface.changeColumn('signature_access_codes', 'access_code', {
      type: Sequelize.STRING(64),
      allowNull: false,
    });
  },

  async down(queryInterface, Sequelize) {
    // Revert back to VARCHAR(6)
    await queryInterface.changeColumn('signature_access_codes', 'access_code', {
      type: Sequelize.STRING(6),
      allowNull: false,
    });
  },
};
