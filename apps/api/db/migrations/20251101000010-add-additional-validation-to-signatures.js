'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('signatures', 'additional_validation', {
      type: Sequelize.JSONB,
      allowNull: true,
      comment:
        'Additional validation data (e.g., CPF, access code ID) for external signers',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('signatures', 'additional_validation');
  },
};
